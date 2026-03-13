import { NextResponse } from "next/server";

export async function GET() {
  // TODO: implement dashboard data endpoint
  return NextResponse.json({ message: "dashboard endpoint" });
}
