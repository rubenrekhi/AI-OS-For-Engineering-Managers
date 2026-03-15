import { NextResponse } from "next/server";
import { executeTool } from "@/lib/composio";
import { getTeamConfig } from "@/repositories/team";

export async function GET() {
  const config = await getTeamConfig();
  const raw = await executeTool("LINEAR_RUN_QUERY_OR_MUTATION", {
    query: `{ cycles(filter: { team: { id: { eq: "${config.linear_team_id}" } }, startsAt: { gt: "${new Date().toISOString()}" } }) { nodes { name startsAt endsAt issues { nodes { id estimate } } } } }`,
  }, config.composio_connection_id!);
  return NextResponse.json(raw);
}
