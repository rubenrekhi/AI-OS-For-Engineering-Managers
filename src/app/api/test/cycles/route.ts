import { NextResponse } from "next/server";
import { runLinearQuery } from "@/utils/tools";
import { getTeamConfig } from "@/repositories/team";

export async function GET() {
  const config = await getTeamConfig();
  const raw = await runLinearQuery(
    `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
    config.composio_connection_id!,
  );
  return NextResponse.json(raw);
}
