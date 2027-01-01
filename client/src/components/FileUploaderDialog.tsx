import { Dialog } from "@headlessui/react";
import { useEffect, useMemo, useState } from "react";

import { bytesToHumanReadableString } from "../helpers";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../store/store";
import { onNotify } from "../store/reducers/notification";

export interface IAttachment {
  _id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: string;
  websiteId: string;
  userId: string;
  createdAt: string;
}

type Props = {
  disabled?: boolean;
  showModal: boolean;
  setShowUploader: any;
  websiteId: string;
  setFileUploaded: (fileUploaded: boolean) => void;
  setAttachment: any;
};

const types = [
  "mp4",
  "mkv",
  "avi",
  "mov",
  "flv",
  "wmv",
  "webm",
  "mpeg",
  "mpg",
  "3gp",
  "ogv",
  "vob",
  "ts",
  "m4v",
  "rm",
  "asf",
  "f4v",
  "f4p",
  "f4a",
  "f4b",
  "m2ts",
  "mts",
  "mxf",
  "svi",
  "amv",
  "divx",
  "qt",
  "yuv",
  "rmvb",
  "viv",
  "nsv",
  "mod",
];

const maxSize = 20;

const checkType = (file: File, types: Array<string>): boolean => {
  const extension = file.name.split(".").pop();
  console.log("extension : ", extension);
  if (extension) {
    return types.includes(extension.toLowerCase());
  }

  return false;
};

const getFileSizeMB = (size: number): number => {
  return size / 1024 / 1024;
};

const FileUploader = (props: Props) => {
  const dispatch = useDispatch<AppDispatch>();
  const [attachment, setAttachment] = useState<File | undefined>(undefined);

  const previewUrl = useMemo(() => {
    if (!attachment) return "";
    return URL.createObjectURL(attachment);
  }, [attachment]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleChanges = (file: File): boolean => {
    if (file) {
      if (!checkType(file, types)) {
        dispatch(
          onNotify({
            title: "Error",
            message: "This file type is not supported!",
            type: "danger",
          })
        );
        return false;
      }
      if (maxSize && getFileSizeMB(file.size) > maxSize) {
        dispatch(
          onNotify({
            title: "Error",
            message: "Size of selected file is bigger than 20 MB!",
            type: "danger",
          })
        );
        return false;
      }
      return true;
    }
    return false;
  };

  const handleInputChange = (ev: any) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;

    const success = handleChanges(file);
    if (success) {
      setAttachment(file);
    }
  };

  const onClose = () => {
    setAttachment(undefined);
    props.setShowUploader(false);
  };

  return (
    <Dialog
      open={Boolean(props.showModal)}
      as="div"
      className="relative z-[60]"
      onClose={onClose}
    >
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div className="fixed z-10 inset-0 overflow-y-auto">
        <div className="flex items-end sm:items-center justify-center min-h-full p-4 text-center sm:p-0">
          <Dialog.Panel className="relative bg-zinc-900 border border-zinc-700/80 rounded-xl text-left overflow-hidden shadow-2xl w-full sm:my-8 sm:max-w-lg">
            <div className="bg-zinc-900 px-4 pt-5 pb-4 sm:p-6">
                  <div className="block absolute top-3 right-3 border-none">
                    <button
                      type="button"
                      className="text-gray-400 p-2 rounded-md bg-transparent hover:text-white hover:bg-gray-800 transition"
                      onClick={onClose}
                    >
                      <span className="sr-only">Close</span>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                        className="size-5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 18 18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  </div>
                  <div className="sm:flex sm:items-start">
                    <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-black sm:mx-0 sm:h-10 sm:w-10">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                        className="size-6"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
                        />
                      </svg>
                    </div>
                    <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left pr-8">
                      <Dialog.Title
                        as="h3"
                        className="text-lg leading-6 font-medium text-gray-100"
                      >
                        Upload Video
                      </Dialog.Title>
                      <p className="mt-1 text-xs text-gray-400">
                        Max file size: {maxSize} MB • MP4, MKV, AVI, MOV, WEBM &amp; more
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-4">
                    <input
                      type="file"
                      id="video-file-upload"
                      name="video-file-upload"
                      accept="video/*,.mkv,.avi,.flv,.wmv,.ts,.m4v,.mov,.webm,.mpg,.mpeg,.3gp,.ogv"
                      onChange={handleInputChange}
                      className="absolute inset-0 z-10 cursor-pointer opacity-0 w-full h-full"
                      disabled={props.disabled}
                    />
                    <div className="flex justify-center px-6 py-10 border-2 border-gray-600 border-dashed rounded-md hover:border-indigo-400 transition">
                      <div className="space-y-2 text-center">
                        {!attachment ? (
                          <>
                            <svg
                              className="mx-auto h-12 w-12 text-gray-400"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="1"
                                d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                            <div className="flex justify-center text-sm text-gray-300">
                              <span className="font-medium text-indigo-400">
                                Choose a video
                              </span>
                              <p className="pl-1 text-gray-400">
                                or drag and drop
                              </p>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col items-center relative z-20">
                            <video
                              className="bg-black w-full max-w-[260px] rounded-lg object-contain"
                              src={previewUrl}
                              controls
                              preload="metadata"
                            />
                            <p className="mt-2 text-sm text-gray-200 break-all max-w-[260px]">
                              {attachment.name}
                            </p>
                            <p className="text-xs text-gray-400">
                              {bytesToHumanReadableString(attachment.size)}
                            </p>
                            <label
                              htmlFor="video-file-upload"
                              className="mt-2 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer underline"
                            >
                              Choose a different video
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end gap-3">
                    <button
                      type="button"
                      className="px-4 py-2 rounded-xl text-sm text-gray-300 bg-gray-800 hover:bg-gray-700 transition"
                      onClick={onClose}
                    >
                      Cancel
                    </button>
                    {attachment && (
                      <button
                        type="button"
                        className="px-5 py-2 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition cursor-pointer"
                        onClick={() => {
                          props.setAttachment(attachment);
                          setAttachment(undefined);
                          props.setShowUploader(false);
                        }}
                      >
                        Upload &amp; Transcode
                      </button>
                    )}
                  </div>
                </div>
          </Dialog.Panel>
        </div>
      </div>
    </Dialog>
  );
};

export default FileUploader;
