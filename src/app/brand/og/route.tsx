import { socialImage } from "@/lib/brand-image";

// Link preview image shared by Open Graph and Twitter cards.
export function GET() {
  return socialImage();
}
