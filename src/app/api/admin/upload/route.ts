import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import { getStorageProvider } from "@/lib/storage";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export const POST = withApiHandler("/api/admin/upload", async (req, _ctx, apiCtx) => {
  if (!apiCtx.userId || apiCtx.userRole !== "ADMIN") {
    throw new ApiError("FORBIDDEN", "Admin privileges required.", 403);
  }

  const formData = await req.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    throw new ApiError("BAD_REQUEST", "No file uploaded.", 400);
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    throw new ApiError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Unsupported file type. Use PNG, JPG, WEBP, or SVG.",
      400
    );
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const storage = getStorageProvider();
  const uploaded = await storage.uploadImage(buffer, file.type, file.name);

  return apiSuccess({ url: uploaded.url, key: uploaded.key }, 201);
});
