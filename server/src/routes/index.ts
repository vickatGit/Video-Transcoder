import { Router, Request, Response, NextFunction } from "express";
const router = Router();
import multer from "multer";
import mongoose from "mongoose";
import { S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { ioSocket } from "..";
import { VideoModel } from "../videoModel";

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

router.post("/upload", (req: any, res: any) => {
  upload.single("file")(req, res, async (multerErr: any) => {
    if (multerErr) {
      if (multerErr.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .send("Size of selected file is bigger than 20 MB!");
      }
      return res.status(400).send(multerErr.message || "Invalid file upload.");
    }

    console.log("got upload request ");
    try {
      const s3 = new S3Client({
        region: process.env.AWS_REGION,
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID as string,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY as string,
        },
      });
      const socketId = req.body.socketId;
      if (socketId && ioSocket) {
        ioSocket.to(socketId).emit("upload_progress", { progress: 0 });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).send("No file uploaded.");
      }

      const { fileName, extension } = separateFileNameAndExtension(
        `temp/${Date.now()}-${file.originalname}`
      );
      const videRes = await VideoModel.create({
        videoName: fileName,
        ext: extension,
        resolutions: {
          "144p": { status: "Pending", url: "", progress: 0 },
          "240p": { status: "Pending", url: "", progress: 0 },
          "360p": { status: "Pending", url: "", progress: 0 },
          "480p": { status: "Pending", url: "", progress: 0 },
          "720p": { status: "Pending", url: "", progress: 0 },
          "1080p": { status: "Pending", url: "", progress: 0 },
        },
      });

      const params = {
        Bucket: process.env.S3_BUCKET_NAME as string,
        Key: `temp/${fileName}.${extension}`,
        Body: file.buffer,
        ContentType: file.mimetype,
      };

      const parallelUploads3 = new Upload({
        client: s3,
        params,
        queueSize: 4,
        partSize: 5 * 1024 * 1024,
      });

      parallelUploads3.on("httpUploadProgress", (progress: any) => {
        const percentCompleted = progress.total
          ? Math.round((progress.loaded * 100) / progress.total)
          : 0;
        console.log(`S3 Upload Progress: ${percentCompleted}%`);

        if (socketId && ioSocket) {
          ioSocket
            .to(socketId)
            .emit("upload_progress", { progress: percentCompleted });
        }
      });

      await parallelUploads3.done();
      return res.json({ message: "File uploaded successfully", videRes });
    } catch (error: any) {
      console.error("Error uploading to S3:", error);
      return error.message
        ? res.status(500).send(error.message)
        : res.status(500).send(error);
    }
  });
});

function separateFileNameAndExtension(filePath: string): {
  fileName: string;
  extension: string;
} {
  const lastSlashIndex = filePath.lastIndexOf("/");
  const fileNameWithExtension =
    lastSlashIndex !== -1 ? filePath.substring(lastSlashIndex + 1) : filePath;
  const lastDotIndex = fileNameWithExtension.lastIndexOf(".");
  const fileName =
    lastDotIndex !== -1
      ? fileNameWithExtension.substring(0, lastDotIndex)
      : fileNameWithExtension;
  const extension =
    lastDotIndex !== -1
      ? fileNameWithExtension.substring(lastDotIndex + 1)
      : "";
  return { fileName, extension };
}

router.get("/video/:id", async (req: any, res: any) => {
  try {
    const { id } = req.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Valid video ID is required" });
    }
    const video = await VideoModel.findById(id);
    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }
    return res.status(200).json(video);
  } catch (err: any) {
    console.error("Error fetching video status:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/get_videos", async (_req: any, res: any) => {
  try {
    const videos = await VideoModel.find().sort({ createdAt: -1 }).limit(20);
    return res.status(200).json(videos);
  } catch (err: any) {
    console.error("Error fetching videos:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
