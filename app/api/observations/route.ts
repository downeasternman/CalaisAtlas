import { NextResponse } from "next/server";
import { getObservationsPayload } from "@/lib/data/analytics";

export async function GET() {
  const { status, observations, feed, flaggedParcelIds } =
    await getObservationsPayload("calais");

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

  return NextResponse.json({
    observations,
    feed,
    flaggedParcelIds,
  });
}
