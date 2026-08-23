import { NextResponse } from "next/server";
import { getObservationsForParcel } from "@/lib/data/analytics";
import { getParcelById } from "@/lib/data/parcels";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parcelId = decodeURIComponent(id);

  const parcel = await getParcelById(parcelId);
  if (!parcel) {
    return NextResponse.json({ error: "Parcel not found" }, { status: 404 });
  }

  const { status, observations } = await getObservationsForParcel(parcelId);

  if (status.state === "missing") {
    return NextResponse.json(
      {
        error: "Observations data unavailable",
        hint: "Run pnpm phase:calais:analytics after phase:calais.",
      },
      { status: 503 },
    );
  }
  if (status.state === "error") {
    return NextResponse.json(
      { error: "Observations data failed to load", detail: status.errorMessage },
      { status: 503 },
    );
  }

  return NextResponse.json({ observations });
}
