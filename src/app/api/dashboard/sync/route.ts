import { NextResponse } from "next/server";
import { inngest } from "@/inngest/client";

export async function POST() {
  await inngest.send({ name: "dashboard/sync" });
  return NextResponse.json({ ok: true });
}
