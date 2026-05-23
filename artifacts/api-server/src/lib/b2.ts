import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const B2_ENDPOINT = process.env.B2_ENDPOINT;
const B2_REGION = process.env.B2_REGION;
const B2_KEY_ID = process.env.B2_KEY_ID;
const B2_APPLICATION_KEY = process.env.B2_APPLICATION_KEY;
const B2_BUCKET_NAME = process.env.B2_BUCKET_NAME;

const b2 = (B2_ENDPOINT && B2_KEY_ID && B2_APPLICATION_KEY) ? new S3Client({
  endpoint: B2_ENDPOINT,
  region: B2_REGION || "us-west-002",
  credentials: {
    accessKeyId: B2_KEY_ID,
    secretAccessKey: B2_APPLICATION_KEY,
  },
}) : null;

export async function getPresignedUploadUrl(key: string, contentType: string) {
  if (!b2 || !B2_BUCKET_NAME) throw new Error("B2 credentials not configured");

  const command = new PutObjectCommand({
    Bucket: B2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(b2, command, { expiresIn: 3600 });
  const publicUrl = `${process.env.B2_PUBLIC_URL}/${key}`;

  return { uploadUrl, publicUrl };
}

export async function uploadContent(key: string, content: string, contentType: string = "text/plain") {
  if (!b2 || !B2_BUCKET_NAME) throw new Error("B2 credentials not configured");

  const command = new PutObjectCommand({
    Bucket: B2_BUCKET_NAME,
    Key: key,
    Body: content,
    ContentType: contentType,
  });

  await b2.send(command);
  return `${process.env.B2_PUBLIC_URL}/${key}`;
}

export async function deleteObject(key: string) {
  if (!b2 || !B2_BUCKET_NAME) return;

  const command = new DeleteObjectCommand({
    Bucket: B2_BUCKET_NAME,
    Key: key,
  });

  await b2.send(command);
}
