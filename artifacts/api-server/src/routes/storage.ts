import { Router, type IRouter } from "express";
import express from "express";
import { getPresignedUploadUrl } from "../lib/b2";
import crypto from "crypto";
import sharp from "sharp";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const B2_ENDPOINT = process.env.B2_ENDPOINT;
const B2_REGION = process.env.B2_REGION;
const B2_KEY_ID = process.env.B2_KEY_ID;
const B2_APPLICATION_KEY = process.env.B2_APPLICATION_KEY;
const B2_BUCKET_NAME = process.env.B2_BUCKET_NAME;
const B2_PUBLIC_URL = process.env.B2_PUBLIC_URL;

const b2 = (B2_ENDPOINT && B2_KEY_ID && B2_APPLICATION_KEY) ? new S3Client({
  endpoint: B2_ENDPOINT,
  region: B2_REGION || "us-west-002",
  credentials: {
    accessKeyId: B2_KEY_ID,
    secretAccessKey: B2_APPLICATION_KEY,
  },
}) : null;

const router: IRouter = Router();

router.post("/storage/uploads/request-url", async (req, res) => {
  try {
    const { filename, contentType } = req.body;
    
    if (!filename || !contentType) {
      res.status(400).json({ error: "filename and contentType are required" });
      return;
    }

    const extension = filename.split(".").pop();
    const key = `uploads/${crypto.randomUUID()}.${extension}`;
    
    const { uploadUrl, publicUrl } = await getPresignedUploadUrl(key, contentType);

    res.json({ uploadUrl, objectPath: publicUrl });
  } catch (err) {
    console.error("Failed to generate upload URL:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Server-side image upload endpoint to avoid CORS issues
// Use raw middleware to get binary data
router.post("/storage/uploads/image", express.raw({ type: 'application/octet-stream', limit: '10mb' }), async (req, res) => {
  try {
    const buffer = req.body as Buffer;
    
    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: "No image data provided" });
      return;
    }

    // Compress image using sharp
    const compressedBuffer = await sharp(buffer)
      .resize(1200, 800, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();

    if (!b2 || !B2_BUCKET_NAME) {
      console.error("B2 not configured - check environment variables");
      res.status(500).json({ error: "File upload service not configured" });
      return;
    }

    const key = `uploads/${crypto.randomUUID()}.jpg`;
    const command = new PutObjectCommand({
      Bucket: B2_BUCKET_NAME,
      Key: key,
      Body: compressedBuffer,
      ContentType: "image/jpeg",
    });

    await b2.send(command);
    const url = `${B2_PUBLIC_URL}/${key}`;

    res.json({ success: true, url });
  } catch (err) {
    console.error("Failed to process image:", err);
    res.status(500).json({ error: "Failed to process image", details: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
