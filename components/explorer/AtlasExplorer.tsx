"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { MapFlyTarget, PlaceSearchResult } from "@/lib/types/explorer";
import type { ParcelWithSources } from "@/lib/types/parcel";
import type { ComparablePeersResult } from "@/lib/analytics/comparable-peers";
import type {
  ObservationFeedRow,
  PublicObservationView,
} from "@/lib/analytics/observation-display";
import { bboxToFitBounds } from "@/lib/geo/bbox";
import { Header } from "@/components/layout/Header";
import { ObservationsFeed } from "@/components/explorer/ObservationsFeed";
import { AtlasMap } from "@/components/map/AtlasMap";
import type { CohortVisibility } from "@/components/map/ParcelValuationLegend";
import { MapHint } from "@/components/map/MapHint";
import { ParcelDetailPanel } from "@/components/parcel/ParcelDetailPanel";

export function AtlasExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlParcelHandled = useRef(false);
  const comparablesReadyRef = useRef<Promise<void> | null>(null);

  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [parcelDetail, setParcelDetail] = useState<ParcelWithSources | null>(null);
  const [parcelLoading, setParcelLoading] = useState(false);
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<MapFlyTarget | null>(null);

  const [cohortVisibility, setCohortVisibility] = useState<CohortVisibility>("both");

  const [observationsAvailable, setObservationsAvailable] = useState(false);
  const [observationsLoading, setObservationsLoading] = useState(true);
  const [observationsError, setObservationsError] = useState<string | null>(null);
  const [publicObservations, setPublicObservations] = useState<PublicObservationView[]>([]);
  const [observationFeed, setObservationFeed] = useState<ObservationFeedRow[]>([]);
  const [flaggedParcelIds, setFlaggedParcelIds] = useState<string[]>([]);
  const [showFlaggedParcels, setShowFlaggedParcels] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);

  const [comparablePeers, setComparablePeers] = useState<ComparablePeersResult | null>(null);
  const [comparablesLoading, setComparablesLoading] = useState(false);

  const parcelObservations = useMemo(() => {
    if (!selectedParcelId) return [];
    return publicObservations.filter((observation) =>
      observation.parcelIds.includes(selectedParcelId),
    );
  }, [publicObservations, selectedParcelId]);

  const waitForPrintReady = useCallback(async () => {
    if (comparablesReadyRef.current) {
      await comparablesReadyRef.current;
    }
  }, []);

  useEffect(() => {
    setObservationsLoading(true);
    setObservationsError(null);
    fetch("/api/observations")
      .then(async (response) => {
        if (response.status === 503) {
          setObservationsAvailable(false);
          setPublicObservations([]);
          setObservationFeed([]);
          setFlaggedParcelIds([]);
          return;
        }
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? "Could not load observations");
        }
        const data = (await response.json()) as {
          observations: PublicObservationView[];
          feed: ObservationFeedRow[];
          flaggedParcelIds: string[];
        };
        setObservationsAvailable(true);
        setPublicObservations(data.observations);
        setObservationFeed(data.feed);
        setFlaggedParcelIds(data.flaggedParcelIds);
      })
      .catch((err: Error) => {
        setObservationsAvailable(false);
        setObservationsError(err.message || "Could not load observations.");
      })
      .finally(() => setObservationsLoading(false));
  }, []);

  const loadParcel = useCallback((id: string, syncUrl = true) => {
    setSelectedParcelId(id);
    setParcelLoading(true);
    setParcelError(null);
    setParcelDetail(null);
    setComparablePeers(null);
    setComparablesLoading(true);

    if (syncUrl) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("parcel", id);
      router.replace(`/?${params.toString()}`, { scroll: false });
    }

    const comparablesPromise = fetch(`/api/parcels/${encodeURIComponent(id)}/comparables`)
      .then(async (response) => {
        if (response.status === 503) return null;
        if (!response.ok) {
          const body = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? "Could not load comparable assessments");
        }
        return (await response.json()) as ComparablePeersResult;
      })
      .then((data) => {
        setComparablePeers(data);
      })
      .catch(() => {
        setComparablePeers(null);
      })
      .finally(() => {
        setComparablesLoading(false);
      });

    comparablesReadyRef.current = comparablesPromise;

    fetch(`/api/parcels/${encodeURIComponent(id)}`)
      .then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? "Parcel not found");
        }
        return r.json();
      })
      .then((data: ParcelWithSources) => {
        setParcelDetail(data);
        if (data.bbox) {
          setFlyTarget({
            key: `parcel-${id}-${Date.now()}`,
            bounds: bboxToFitBounds(data.bbox),
          });
        } else if (data.centroid) {
          setFlyTarget({
            key: `parcel-${id}-${Date.now()}`,
            center: data.centroid,
            zoom: 15,
          });
        }
      })
      .catch((err: Error) => setParcelError(err.message || "Could not load parcel details."))
      .finally(() => setParcelLoading(false));
  }, [router, searchParams]);

  useEffect(() => {
    const parcelParam = searchParams.get("parcel");
    if (!parcelParam || urlParcelHandled.current) return;
    urlParcelHandled.current = true;
    loadParcel(parcelParam, false);
  }, [loadParcel, searchParams]);

  const handlePlaceSelect = useCallback((place: PlaceSearchResult) => {
    if (place.placeType === "municipality" && place.bbox) {
      setFlyTarget({
        key: `place-muni-${place.id}-${Date.now()}`,
        bounds: bboxToFitBounds(place.bbox),
      });
      return;
    }

    if (place.bbox) {
      setFlyTarget({
        key: `place-${place.id}-${Date.now()}`,
        bounds: bboxToFitBounds(place.bbox),
      });
      return;
    }

    setFlyTarget({
      key: `place-${place.id}-${Date.now()}`,
      center: place.centroid,
      zoom: place.placeType === "populated_place" ? 13 : 12,
    });
  }, []);

  const handleParcelSelect = useCallback(
    (id: string) => {
      loadParcel(id, true);
    },
    [loadParcel],
  );

  const handleParcelClose = useCallback(() => {
    setSelectedParcelId(null);
    setParcelDetail(null);
    setParcelError(null);
    setParcelLoading(false);
    setComparablePeers(null);
    setComparablesLoading(false);
    comparablesReadyRef.current = null;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("parcel");
    const next = params.toString();
    router.replace(next ? `/?${next}` : "/", { scroll: false });
  }, [router, searchParams]);

  const handleToggleObservationsFeed = useCallback(() => {
    setFeedOpen((open) => !open);
  }, []);

  return (
    <div className="flex h-screen flex-col atlas-chrome-bg">
      <Header
        onPlaceSelect={handlePlaceSelect}
        onParcelSelect={handleParcelSelect}
        observationsCount={observationFeed.length}
        onToggleObservationsFeed={observationsAvailable ? handleToggleObservationsFeed : undefined}
        observationsFeedOpen={feedOpen}
        cohortVisibility={cohortVisibility}
        flaggedCount={flaggedParcelIds.length}
      />
      <main className="map-container relative flex flex-1 flex-col">
        <AtlasMap
          selectedMunicipalityId="calais"
          selectedParcelId={selectedParcelId}
          flyTarget={flyTarget}
          flaggedParcelIds={flaggedParcelIds}
          showFlaggedParcels={showFlaggedParcels}
          onShowFlaggedParcelsChange={setShowFlaggedParcels}
          cohortVisibility={cohortVisibility}
          onCohortVisibilityChange={setCohortVisibility}
          onParcelSelect={handleParcelSelect}
        />
        <MapHint />
        <ObservationsFeed
          rows={observationFeed}
          loading={observationsLoading}
          error={observationsError}
          available={observationsAvailable}
          open={feedOpen}
          onOpenChange={setFeedOpen}
          onParcelSelect={handleParcelSelect}
        />
        <ParcelDetailPanel
          parcel={parcelDetail}
          loading={parcelLoading}
          error={parcelError}
          observations={parcelObservations}
          observationsLoading={observationsLoading && observationsAvailable}
          comparablePeers={comparablePeers}
          comparablesLoading={comparablesLoading}
          waitForPrintReady={waitForPrintReady}
          onClose={handleParcelClose}
        />
      </main>
    </div>
  );
}
