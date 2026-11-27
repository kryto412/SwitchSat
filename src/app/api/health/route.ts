import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", db: "connected", timestamp },
      { status: 200 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { status: "error", db: "disconnected", timestamp, message: err?.message || String(err) },
      { status: 503 }
    );
  }
}
