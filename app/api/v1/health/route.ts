import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ code: "OK", status: "healthy", timestamp: new Date().toISOString() });
}
