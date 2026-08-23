import { NextResponse } from "next/server";
import { getComparablePeersForParcel } from "@/lib/data/analytics";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parcelId = decodeURIComponent(id);

  const { status, result } = await getComparablePeersForParcel(parcelId);

  if (status.state === "missing") {
    return NextResponse.json(
      {
        error: "Analytics data unavailable",
        hint: "Run pnpm phase:calais:analytics after phase:calais.",
      },
      { status: 503 },
    );
  }
  if (status.state === "error") {
    return NextResponse.json(
      { error: "Analytics data failed to load", detail: status.errorMessage },
      { status: 503 },
    );
  }

  if (!result) {
    return NextResponse.json({ error: "Parcel not found" }, { status: 404 });
  }

  return NextResponse.json(result);
}
