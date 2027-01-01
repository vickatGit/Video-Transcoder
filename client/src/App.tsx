import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { io } from "socket.io-client";
import ErrorBoundary from "./components/ErrorBoundry";
import FileUploader from "./components/FileUploaderDialog";
import NotificationList from "./components/NotificationList";
import Table from "./components/Table";
import { onNotify } from "./store/reducers/notification";
import { AppDispatch } from "./store/store";
import { conf } from "./config";
import transImg from "./assets/transcoder.png";

const socket = io(conf().socketUrl, {
  path: "/api/socket.io",
  transports: ["websocket"],
  secure: conf().socketUrl.startsWith("https://"),
  autoConnect: true,
  reconnection: true,
});

export interface ResolutionData {
  status: string;
  url: string;
  progress: number;
}

const createInitialResolutions = (): Map<string, ResolutionData> =>
  new Map([
    ["1080p", { status: "Pending", url: "", progress: 0 }],
    ["720p", { status: "Pending", url: "", progress: 0 }],
    ["480p", { status: "Pending", url: "", progress: 0 }],
    ["360p", { status: "Pending", url: "", progress: 0 }],
    ["240p", { status: "Pending", url: "", progress: 0 }],
    ["144p", { status: "Pending", url: "", progress: 0 }],
  ]);

function App() {
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [attachment, setAttachment] = useState<File | null>();
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [attachmentUploaded, setAttachmentUploaded] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [activeVideoName, setActiveVideoName] = useState<string>("");
  const [videoResolutions, setVideoResolutions] = useState<
    Map<string, ResolutionData>
  >(createInitialResolutions);

  const dispatch = useDispatch<AppDispatch>();
  const statusSectionRef = useRef<HTMLDivElement | null>(null);
  const activeVideoIdRef = useRef<string | null>(null);
  const isUploadingRef = useRef<boolean>(false);
  const notifiedDoneForRef = useRef<string | null>(null);

  const previewUrl = useMemo(() => {
    if (!attachment) return "";
    return URL.createObjectURL(attachment);
  }, [attachment]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const scrollToStatus = () => {
    setTimeout(() => {
      requestAnimationFrame(() => {
        statusSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }, 80);
  };

  useEffect(() => {
    if (isUploading || attachmentUploaded) {
      scrollToStatus();
    }
  }, [isUploading, attachmentUploaded]);

  const handleVideoResUpdate = (updateData: any) => {
    if (updateData?.operationType === "update") {
      const updatedFields = updateData?.updateDescription?.updatedFields || {};
      setVideoResolutions((prevResolutions) => {
        const newResolutions = new Map(prevResolutions);
        Object.entries(updatedFields).forEach(([key, value]) => {
          if (key.startsWith("resolutions.")) {
            const parts = key.split(".");
            const resolutionKey = parts[1];
            if (parts.length === 2 && value && typeof value === "object") {
              newResolutions.set(resolutionKey, value as ResolutionData);
            } else if (parts.length === 3) {
              const prev = newResolutions.get(resolutionKey) || {
                status: "Pending",
                url: "",
                progress: 0,
              };
              newResolutions.set(resolutionKey, {
                ...prev,
                [parts[2]]: value,
              } as ResolutionData);
            }
          }
        });
        return newResolutions;
      });
    }
  };

  const allResolutionsFinished = useMemo(() => {
    if (!attachmentUploaded) return false;
    const values = Array.from(videoResolutions.values());
    return (
      values.length > 0 &&
      values.every((r) => r.status === "Done" || r.status === "Failed")
    );
  }, [attachmentUploaded, videoResolutions]);

  const isJobInProgress =
    isUploading || (attachmentUploaded && !allResolutionsFinished);
  const hasSessionData = isUploading || attachmentUploaded;

  // Warn user before refreshing, closing tab, or navigating back
  // while transcoding is in progress or after it finishes
  useEffect(() => {
    if (!hasSessionData) return;

    const warningMessage = isJobInProgress
      ? "Your video is currently being uploaded/transcoded. Leaving or refreshing will lose your progress and download links. Are you sure?"
      : "Refreshing or leaving this page will clear your transcoded video status and download links. Are you sure?";

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = warningMessage;
      return warningMessage;
    };

    window.history.pushState({ transcoderGuard: true }, "", window.location.href);
    const handlePopState = () => {
      const shouldLeave = window.confirm(warningMessage);
      if (!shouldLeave) {
        window.history.pushState(
          { transcoderGuard: true },
          "",
          window.location.href
        );
      } else {
        window.removeEventListener("popstate", handlePopState);
        window.history.back();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [hasSessionData, isJobInProgress]);

  useEffect(() => {
    if (!attachmentUploaded || !activeVideoIdRef.current) return;
    const values = Array.from(videoResolutions.values());
    const allDone = values.length > 0 && values.every((r) => r.status === "Done");
    if (allDone && notifiedDoneForRef.current !== activeVideoIdRef.current) {
      notifiedDoneForRef.current = activeVideoIdRef.current;
      dispatch(
        onNotify({
          title: "Video Transcoded Successfully",
          type: "success",
          message: "Your video is ready in all resolutions.",
        })
      );
    }
  }, [videoResolutions, attachmentUploaded, dispatch]);

  // Register socket listeners once & rejoin active job on reconnect
  useEffect(() => {
    const onConnect = () => {
      if (activeVideoIdRef.current) {
        socket.emit("JOIN_TRANSCODER", activeVideoIdRef.current);
      }
    };

    const onTranscriberUpdate = (data: any) => {
      handleVideoResUpdate(data);
    };

    const onUploadProgress = (data: any) => {
      const s3Pct = Math.min(100, Math.max(0, Number(data?.progress) || 0));
      setUploadStage("Saving to cloud storage...");
      setProgress(Math.round(50 + s3Pct * 0.5));
    };

    socket.on("connect", onConnect);
    socket.on("TRANSCRIBER_UPDATE", onTranscriberUpdate);
    socket.on("upload_progress", onUploadProgress);

    axios.get(conf().baseUrl).catch(() => {
      // ignore warmup ping error
    });

    return () => {
      socket.off("connect", onConnect);
      socket.off("TRANSCRIBER_UPDATE", onTranscriberUpdate);
      socket.off("upload_progress", onUploadProgress);
    };
  }, []);

  useEffect(() => {
    if (attachment) {
      handleUpload();
    }
  }, [attachment]);

  const handleUpload = async () => {
    if (!attachment || isUploadingRef.current || isJobInProgress) return;

    if (!socket.id) {
      dispatch(
        onNotify({
          title: "Still connecting to server",
          type: "warn",
          message:
            "Real-time connection isn't ready yet. Please wait a second and try again.",
        })
      );
      setAttachment(null);
      return;
    }

    isUploadingRef.current = true;
    setIsUploading(true);
    setAttachmentUploaded(false);
    setVideoResolutions(createInitialResolutions());
    setActiveVideoName(attachment.name);
    setProgress(0);
    setUploadStage("Uploading to server...");
    notifiedDoneForRef.current = null;
    scrollToStatus();

    const formData = new FormData();
    formData.append("file", attachment);
    formData.append("socketId", socket.id);

    try {
      const res = await axios.post(`${conf().baseUrl}/api/upload`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const clientPct = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setProgress(Math.round(clientPct * 0.5));
          }
        },
      });

      const videoId = res.data?.videRes?._id?.toString();
      if (videoId) {
        activeVideoIdRef.current = videoId;
        socket.emit("JOIN_TRANSCODER", videoId);
      }

      setProgress(100);
      setUploadStage("Queued for transcoding...");
      setAttachmentUploaded(true);
      setAttachment(null);
      scrollToStatus();
    } catch (err: any) {
      setAttachmentUploaded(false);
      setAttachment(null);
      setProgress(0);
      setUploadStage("");
      console.error(err);

      dispatch(
        onNotify({
          title: "Failed to upload video",
          type: "danger",
          message:
            typeof err?.response?.data === "string"
              ? err.response.data
              : "Internal error occurred while uploading your video.",
        })
      );
    } finally {
      isUploadingRef.current = false;
      setIsUploading(false);
    }
  };

  const hasActiveSection = isUploading || attachmentUploaded || Boolean(attachment);

  return (
    <ErrorBoundary type="chat">
      <>
        <NotificationList />
        <div className="w-full bg-black px-4 sm:px-8 md:px-12 py-4 sm:py-8 md:py-10 min-h-dvh flex items-stretch">
          <div className="relative w-full custom-bg rounded-xl overflow-hidden animate-border flex">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black opacity-90 z-10 pointer-events-none" />

            <div className="relative z-20 w-full bg-black bg-opacity-50 backdrop-blur-3xl flex flex-col md:flex-row items-center justify-between rounded-xl">
              <div className="w-full flex-1 flex flex-col items-start justify-center p-6 sm:p-10 md:p-14">
                <h2 className="text-white font-bold text-3xl sm:text-4xl md:text-5xl leading-tight">
                  Transform Your Videos Effortlessly
                </h2>
                <h3 className="text-sm sm:text-base md:text-lg text-gray-300 mt-3 max-w-2xl">
                  Fast, reliable video transcoding into 1080p, 720p, 480p, 360p,
                  240p, and 144p resolutions.
                </h3>
                {!isJobInProgress ? (
                  <button
                    type="button"
                    className="mt-10 sm:mt-14 px-6 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition cursor-pointer"
                    onClick={() => setShowUploader(true)}
                  >
                    {allResolutionsFinished
                      ? "Upload Another Video"
                      : "Get Started"}
                  </button>
                ) : (
                  <p className="mt-10 sm:mt-14 text-sm text-indigo-300 font-medium">
                    Transcoding in progress, please keep this page open until it
                    completes.
                  </p>
                )}
              </div>
              <div className="flex-1 w-full p-6 sm:p-10 md:p-12 overflow-hidden flex justify-center items-center">
                <img
                  src={transImg}
                  alt="Video transcoder preview"
                  className="w-full max-w-md lg:max-w-xl object-contain"
                />
              </div>
            </div>
          </div>

          <FileUploader
            showModal={showUploader}
            websiteId=""
            setShowUploader={setShowUploader}
            setFileUploaded={() => {}}
            disabled={isJobInProgress}
            setAttachment={setAttachment}
          />
        </div>

        {hasActiveSection && (
          <div
            ref={statusSectionRef}
            className="w-full min-h-[50dvh] bg-black pb-16 pt-6 scroll-mt-4"
          >
            {isUploading && (
              <div className="w-[92%] max-w-5xl mx-auto mb-6 rounded-xl bg-zinc-900/90 border border-zinc-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-white truncate pr-4">
                    {uploadStage || "Uploading..."}{" "}
                    {activeVideoName ? `(${activeVideoName})` : ""}
                  </p>
                  <span className="text-sm font-semibold text-indigo-300 tabular-nums">
                    {progress}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {attachment && previewUrl && (
                  <div className="mt-4 max-w-sm rounded-lg overflow-hidden border border-zinc-800">
                    <video
                      controls
                      src={previewUrl}
                      className="w-full bg-black"
                    />
                  </div>
                )}
              </div>
            )}

            {attachmentUploaded && (
              <>
                {activeVideoName && (
                  <p className="w-[92%] max-w-5xl mx-auto mb-3 text-xs text-zinc-400 truncate">
                    Active video: <span className="text-zinc-200">{activeVideoName}</span>
                  </p>
                )}
                <Table videoResolutions={videoResolutions} />
              </>
            )}
          </div>
        )}
      </>
    </ErrorBoundary>
  );
}

export default App;
