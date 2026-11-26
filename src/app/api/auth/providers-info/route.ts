import { apiSuccess, withApiHandler } from "@/lib/api-utils";
import { isGoogleAuthConfigured } from "@/lib/auth";

export const GET = withApiHandler("/api/auth/providers-info", async () => {
  return apiSuccess({
    googleEnabled: isGoogleAuthConfigured,
  });
});
