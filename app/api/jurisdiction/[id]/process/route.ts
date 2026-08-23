import { NextResponse } from "next/server";
import { getJurisdictionProcess } from "@/lib/jurisdiction/process";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const municipalityId = decodeURIComponent(id);
  const process = await getJurisdictionProcess(municipalityId);

  if (!process) {
    return NextResponse.json({ error: "Jurisdiction process data not found" }, { status: 404 });
  }

  return NextResponse.json(process);
}
