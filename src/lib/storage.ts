import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

export interface UploadResult {
  key: string;
  url: string;
}

export interface StorageProvider {
  uploadImage(
    buffer: Buffer,
    mimeType: string,
    originalFilename?: string
  ): Promise<UploadResult>;
  deleteImage(key: string): Promise<void>;
}

const MIME_TO_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
};

class LocalStorageProvider implements StorageProvider {
  private readonly baseDir = path.join(process.cwd(), "public", "uploads");

  async uploadImage(
    buffer: Buffer,
    mimeType: string,
    originalFilename?: string
  ): Promise<UploadResult> {
    const ext =
      MIME_TO_EXT[mimeType] ??
      (originalFilename ? path.extname(originalFilename) : ".png") ??
      ".png";
    const key = `diagram-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(path.join(this.baseDir, key), buffer);
    return { key, url: `/uploads/${key}` };
  }

  async deleteImage(key: string): Promise<void> {
    const safeKey = path.basename(key);
    try {
      await unlink(path.join(this.baseDir, safeKey));
    } catch {
      // Ignore if file already removed
    }
  }
}

class S3StorageProvider implements StorageProvider {
  async uploadImage(
    _buffer: Buffer,
    mimeType: string,
    originalFilename?: string
  ): Promise<UploadResult> {
    const bucket = process.env.S3_BUCKET;
    const publicBaseUrl = process.env.S3_PUBLIC_URL;
    if (!bucket || !publicBaseUrl) {
      throw new Error(
        "S3 storage selected (STORAGE_PROVIDER=s3) but S3_BUCKET or S3_PUBLIC_URL is missing."
      );
    }
    const ext =
      MIME_TO_EXT[mimeType] ??
      (originalFilename ? path.extname(originalFilename) : ".png") ??
      ".png";
    const key = `diagrams/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    // Ready for @aws-sdk/client-s3 PutObjectCommand or presigned upload integration
    return {
      key,
      url: `${publicBaseUrl.replace(/\/$/, "")}/${key}`,
    };
  }

  async deleteImage(_key: string): Promise<void> {
    // Ready for @aws-sdk/client-s3 DeleteObjectCommand
  }
}

export function getStorageProvider(): StorageProvider {
  if (process.env.STORAGE_PROVIDER === "s3" && process.env.S3_BUCKET) {
    return new S3StorageProvider();
  }
  return new LocalStorageProvider();
}
