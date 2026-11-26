import { ApiError, apiSuccess, withApiHandler } from "@/lib/api-utils";
import type { SatSection } from "@/lib/sat-taxonomy";
import { getPracticeCounts } from "@/lib/services/practice.service";

export const GET = withApiHandler("/api/practice/counts", async (req, _ctx, apiCtx) => {
  if (!apiCtx.userId) {
    throw new ApiError("UNAUTHORIZED", "Unauthorized", 401);
  }

  const { searchParams } = new URL(req.url);
  const section: SatSection =
    searchParams.get("section") === "MATH" ? "MATH" : "RW";
  const domainsParam = searchParams.get("domains");
  const skillsParam = searchParams.get("skills");
  const rawFilter = searchParams.get("filterMode") ?? "unseen";
  const filterMode =
    rawFilter === "all" || rawFilter === "mistakes" ? rawFilter : "unseen";

  const domains = domainsParam
    ? domainsParam.split(",").map((d) => d.trim()).filter(Boolean)
    : [];
  const skills = skillsParam
    ? skillsParam.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const counts = await getPracticeCounts({
    userId: apiCtx.userId,
    section,
    domains,
    skills,
    filterMode,
  });

  return apiSuccess(counts);
});
