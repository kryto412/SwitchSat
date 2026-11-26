import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import { isLocalDeviceRequest } from "@/lib/device-guard";

const { auth } = NextAuth(authConfig);

const STEALTH_ADMIN_PATH = (
  process.env.NEXT_PUBLIC_ADMIN_PATH || "/internal-portal-9x7k"
).replace(/\/$/, "");

export default auth((req) => {
  const pathname = req.nextUrl.pathname;
  const isLocal = isLocalDeviceRequest(req.headers);
  const role = req.auth?.user?.role;

  // 1. Stealth Admin Portal slug: only visible on host device, 404 to students/remote users
  if (
    pathname === STEALTH_ADMIN_PATH ||
    pathname.startsWith(`${STEALTH_ADMIN_PATH}/`)
  ) {
    if (!isLocal || (req.auth?.user && role !== "ADMIN")) {
      return NextResponse.rewrite(new URL("/not-found", req.url), { status: 404 });
    }
    if (!req.auth?.user) {
      return NextResponse.rewrite(new URL("/admin-login", req.url));
    }
    const subPath = pathname.slice(STEALTH_ADMIN_PATH.length) || "";
    return NextResponse.rewrite(new URL(`/admin${subPath}`, req.url));
  }

  // 2. Direct /admin, /admin/*, /api/admin/*:
  //    Return 404 (or 403 for API) to remote users, unauthenticated users, and students
  const isDirectAdminPage =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  if (isDirectAdminPage) {
    if (!isLocal || !req.auth?.user || role !== "ADMIN") {
      return NextResponse.rewrite(new URL("/not-found", req.url), { status: 404 });
    }
  }

  if (pathname.startsWith("/api/admin/")) {
    if (!isLocal || !req.auth?.user || role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin access is restricted to the host server device." },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/exam/:path*",
    "/results/:path*",
    "/practice/:path*",
    "/mistakes/:path*",
    "/admin",
    "/admin/:path*",
    "/api/admin/:path*",
    "/internal-portal-9x7k",
    "/internal-portal-9x7k/:path*",
  ],
};
