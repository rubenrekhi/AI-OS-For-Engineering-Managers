import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const body = await req.json();

  // TODO: implement summary endpoint
  return NextResponse.json({ message: "summary endpoint" });
}
