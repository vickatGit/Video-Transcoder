import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./connectDb";
import videoRoutes from "./routes";
import { VideoModel } from "./videoModel";
import mongoose from "mongoose";
import { conf } from "./config";

dotenv.config(); // Load environment variables

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

connectDB(); // Connect to MongoDB

// Use routes
app.get("/", (req: any, res: any) => {
  return res.status(200).send({
    message: "Server Headl is Good 🚀🚀",
  });
});
app.use("/api", videoRoutes);

const server = app.listen(PORT, () => {
  console.log(`⚡ Server is running on http://localhost:${PORT}`);
});

const io = require("socket.io")(server, {
  path: "/api/socket.io",
  cors: {
    origin: (origin: any, callback: any) => {
      const allowedOrigins =
        process.env.ENV === "DEV"
          ? ["http://localhost:5173", "http://localhost:5174"]
          : [conf().appUrl];
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
  },
  maxHttpBufferSize: 1e8,
});

export let ioSocket: any = io;
io.on("connection", (socket: any) => {
  console.log("socket got connected : ", socket?.id);
  let activeChangeStream: any = null;

  const closeActiveStream = async () => {
    if (activeChangeStream) {
      try {
        await activeChangeStream.close();
      } catch (err) {
        console.error("Error closing change stream:", err);
      }
      activeChangeStream = null;
    }
  };

  socket.on("JOIN_TRANSCODER", async (videoId: string) => {
    console.log(`socket id : ${socket.id} joined ${videoId}`);
    if (!videoId || !mongoose.Types.ObjectId.isValid(videoId)) {
      console.warn("Invalid videoId for JOIN_TRANSCODER:", videoId);
      return;
    }

    await closeActiveStream();

    try {
      const pipeline = [
        {
          $match: {
            "documentKey._id": new mongoose.Types.ObjectId(videoId),
          },
        },
      ];
      activeChangeStream = VideoModel.watch(pipeline);

      activeChangeStream.on("change", (change: any) => {
        console.log("📌 Change detected:", change);
        socket.emit("TRANSCRIBER_UPDATE", change);
      });

      activeChangeStream.on("error", (err: any) => {
        console.error("❌ Change stream error:", err);
      });
    } catch (err) {
      console.error("❌ Error watching document:", err);
    }
  });

  socket.on("disconnect", () => {
    console.log("socket disconnected:", socket?.id);
    closeActiveStream();
  });
});
