import { apiSuccess, withApiHandler } from "@/lib/api-utils";
import { isGoogleAuthConfigured } from "@/lib/auth";

export const GET = withApiHandler("/api/auth/providers-status", async () => {
  return apiSuccess({
    google: isGoogleAuthConfigured,
  });
});
