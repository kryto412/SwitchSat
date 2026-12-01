import { redirect } from "next/navigation";

// Email verification has been removed; accounts are active right after sign-up.
// Keep this route so old links and bookmarks land somewhere useful.
export default function VerifyEmailPage() {
  redirect("/dashboard");
}
