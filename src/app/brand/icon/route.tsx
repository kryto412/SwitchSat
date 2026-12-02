import { iconImage } from "@/lib/brand-image";

// Served as a plain route (not app/icon.tsx) because Next's metadata-route
// loader breaks on project paths containing an apostrophe.
export function GET() {
  return iconImage(32);
}
