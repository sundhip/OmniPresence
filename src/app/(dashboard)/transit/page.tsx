"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Bike,
  Bus,
  Calendar,
  Car,
  Clock,
  Compass,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { omniApi } from "@/lib/api/client";
import {
  OmniBentoGrid,
  OmniButton,
  OmniCard,
  OmniSelect,
  OmniStateBanner,
  OmniTextField,
  OmniTimeline,
} from "@/components/omnifluid";
import {
  OmniConnect,
  OmniMorph,
  OmniReveal,
  OmniWeather,
} from "@/components/omnimotion";

interface SavedLocationRow {
  id: string;
  label: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

interface RouteOption {
  mode: "walk" | "cycle" | "drive" | "transit";
  status: string;
  distance_km: number | null;
  duration_minutes: number | null;
  estimated_cost_minor: number | null;
  currency: string;
  data_freshness: string;
  cost_assumptions: string;
  coordinates: number[][];
}

interface CompareResponse {
  origin: { label: string; lat: number; lon: number };
  destination: { label: string; lat: number; lon: number };
  routes: RouteOption[];
  weather: {
    temperature_c: number;
    condition_text: string;
    precipitation_probability: number;
    rain_mm: number;
    wind_speed_kmh: number;
    data_freshness: string;
    advisories: string[];
    caution_modes: string[];
  };
  event_plan: {
    event_id: string;
    event_title: string;
    starts_at: string;
    recommended_departure_at: string;
    buffer_minutes: number;
    assumed_mode: string;
  } | null;
  finance_impact: {
    remaining_budget_minor: number;
    drive_cost_minor: number;
    affordable: boolean;
  };
  outfit_suggestion: {
    items: string[];
    explanation: string;
  } | null;
  op_ai_explanation: string;
  attribution: string;
}

interface JourneyRow {
  id: string;
  event_id: string | null;
  origin_label: string;
  destination_label: string;
  mode: string;
  departure_at: string;
  duration_minutes: number;
  distance_km: number;
  estimated_cost_minor: number;
  currency: string;
  data_freshness: string;
  cost_assumptions: string | null;
}

interface EventItem {
  id: string;
  title: string;
  location: string | null;
  starts_at: string;
}

const MODE_META: Record<
  string,
  { label: string; color: string; icon: React.ReactNode }
> = {
  walk: {
    label: "Walking",
    color: "#268E82",
    icon: <Footprints className="h-4 w-4" />,
  },
  cycle: {
    label: "Cycling",
    color: "#4275D9",
    icon: <Bike className="h-4 w-4" />,
  },
  drive: {
    label: "Driving",
    color: "#7265E8",
    icon: <Car className="h-4 w-4" />,
  },
  transit: {
    label: "Public Transit",
    color: "#E99B62",
    icon: <Bus className="h-4 w-4" />,
  },
};

export default function OmniTransitPage() {
  const qc = useQueryClient();
  const [hasAuth, setHasAuth] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
  ).replace(/\/+$/, "");

  // Origin & destination coordinates
  const [originLabel, setOriginLabel] = useState("Bengaluru Central");
  const [originLat, setOriginLat] = useState("12.9716");
  const [originLon, setOriginLon] = useState("77.5946");
  const [destLabel, setDestLabel] = useState("Indiranagar Metro");
  const [destLat, setDestLat] = useState("12.9784");
  const [destLon, setDestLon] = useState("77.6408");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [selectedMode, setSelectedMode] = useState<string>("drive");

  // Search & Saved Location form
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<{
    saved_matches: { label: string; latitude: number | null; longitude: number | null; data_freshness: string }[];
    provider_results: { label: string; latitude: number; longitude: number; data_freshness: string }[];
    provider_status: string;
    provider_note: string;
  } | null>(null);

  const [newLocLabel, setNewLocLabel] = useState("");
  const [newLocAddr, setNewLocAddr] = useState("");
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);

  useEffect(() => {
    const tok = localStorage.getItem("omnixperience_access_token");
    if (tok) {
      omniApi.setAccessToken(tok);
      setToken(tok);
      setHasAuth(true);
    }
  }, []);

  const authHeaders = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  // Initialize MapLibre GL JS when container mounts
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    let cancelled = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (cancelled || !mapContainerRef.current) return;
        try {
          const map = new maplibregl.Map({
            container: mapContainerRef.current,
            style: {
              version: 8,
              sources: {
                osm: {
                  type: "raster",
                  tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
                  tileSize: 256,
                  attribution: "© OpenStreetMap contributors",
                },
              },
              layers: [{ id: "osm", type: "raster", source: "osm" }],
            },
            center: [Number(originLon) || 77.5946, Number(originLat) || 12.9716],
            zoom: 12,
          });
          mapInstanceRef.current = map;
        } catch {
          // Headless / WebGL-less environments fall back gracefully to SVG route canvas
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [originLat, originLon]);

  const providersQ = useQuery({
    queryKey: ["mobility", "providers"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/mobility/providers/status`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: Record<string, { status: string; provider: string }> };
    },
    enabled: hasAuth && Boolean(token),
  });

  const locationsQ = useQuery({
    queryKey: ["mobility", "locations"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/mobility/locations`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: SavedLocationRow[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const journeysQ = useQuery({
    queryKey: ["mobility", "journeys"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/mobility/journeys`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: JourneyRow[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const eventsQ = useQuery({
    queryKey: ["planning", "events", "transit"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/planning/events?page_size=20`, {
        headers: authHeaders,
      });
      return (await res.json()) as { data: EventItem[] };
    },
    enabled: hasAuth && Boolean(token),
  });

  const compareM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/mobility/routes/compare`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          origin_label: originLabel.trim() || "Origin",
          origin_lat: Number(originLat),
          origin_lon: Number(originLon),
          dest_label: destLabel.trim() || "Destination",
          dest_lat: Number(destLat),
          dest_lon: Number(destLon),
          event_id: selectedEventId || null,
        }),
      });
      if (!res.ok) throw new Error("Route comparison failed");
      return ((await res.json()) as { data: CompareResponse }).data;
    },
  });

  const searchM = useMutation({
    mutationFn: async (q: string) => {
      const res = await fetch(
        `${apiBase}/mobility/locations/search?q=${encodeURIComponent(q)}`,
        { headers: authHeaders }
      );
      if (!res.ok) throw new Error("Location search failed");
      return (await res.json()).data;
    },
    onSuccess: (data) => setSearchResults(data),
  });

  const saveLocM = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${apiBase}/mobility/locations`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newLocLabel.trim(),
          address: newLocAddr.trim(),
          latitude: Number(originLat),
          longitude: Number(originLon),
        }),
      });
      if (!res.ok) throw new Error("Failed to save location");
      return res.json();
    },
    onSuccess: () => {
      setNewLocLabel("");
      setNewLocAddr("");
      setStatusBanner("Saved location added.");
      qc.invalidateQueries({ queryKey: ["mobility", "locations"] });
    },
  });

  const deleteLocM = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${apiBase}/mobility/locations/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to delete location");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mobility", "locations"] }),
  });

  const saveJourneyM = useMutation({
    mutationFn: async (route: RouteOption) => {
      const res = await fetch(`${apiBase}/mobility/journeys`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: selectedEventId || null,
          origin_label: originLabel,
          destination_label: destLabel,
          mode: route.mode,
          duration_minutes: route.duration_minutes || 15,
          distance_km: route.distance_km || 0,
          estimated_cost_minor: route.estimated_cost_minor || 0,
          currency: route.currency,
          data_freshness: route.data_freshness,
          cost_assumptions: route.cost_assumptions,
        }),
      });
      if (!res.ok) throw new Error("Failed to save journey");
      return res.json();
    },
    onSuccess: () => {
      setStatusBanner("Journey logged to history.");
      qc.invalidateQueries({ queryKey: ["mobility", "journeys"] });
    },
  });

  const deleteJourneyM = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${apiBase}/mobility/journeys/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      if (!res.ok) throw new Error("Failed to delete journey");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mobility", "journeys"] }),
  });

  const requestCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation is not supported in this browser.");
      return;
    }
    setGeoStatus("Requesting location permission...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOriginLabel("Current GPS Location");
        setOriginLat(pos.coords.latitude.toFixed(5));
        setOriginLon(pos.coords.longitude.toFixed(5));
        setGeoStatus("Origin updated from browser geolocation.");
      },
      (err) => {
        setGeoStatus(`Location permission unavailable (${err.message}).`);
      },
      { timeout: 6000 }
    );
  };

  if (!hasAuth) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <OmniCard chromaticSurface accent="teal" className="space-y-2 p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#268E82]">
            OmniTransit · Mobility & Environmental Intelligence
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--omni-text-primary)]">
            Map-First Route Comparison & Departure Planning
          </h1>
          <p className="text-xs text-[var(--omni-text-secondary)]">
            MapLibre + OpenStreetMap visualization, honest live vs. estimated routing, Open-Meteo weather advisories, and OmniPlan departure timing.
          </p>
        </OmniCard>
        <OmniStateBanner
          kind="empty"
          title="Sign in required"
          description="Sign in to access OmniTransit route planning, weather advisories, and saved locations."
          actionLabel="Sign In"
          onAction={() => {
            window.location.href = "/login";
          }}
        />
      </div>
    );
  }

  const compareData = compareM.data;
  const savedLocations = locationsQ.data?.data ?? [];
  const journeys = journeysQ.data?.data ?? [];
  const events = eventsQ.data?.data ?? [];
  const weatherCond: "clear" | "rain" | "overcast" = compareData
    ? compareData.weather.rain_mm > 0.2
      ? "rain"
      : compareData.weather.condition_text.toLowerCase().includes("cloud") ||
          compareData.weather.condition_text.toLowerCase().includes("overcast")
        ? "overcast"
        : "clear"
    : "clear";

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <OmniReveal>
        <header className="flex flex-col gap-4 rounded-[20px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#268E82]">
              OmniTransit · Mobility & Environmental Intelligence
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--omni-text-primary)]">
              Map-First Route Comparison & Departure Planning
            </h1>
            <p className="mt-1 text-xs text-[var(--omni-text-secondary)]">
              Honest live vs. estimated routing, Open-Meteo weather advisories, OmniPlan departures, and OmniFinance cost awareness.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OmniButton
              size="sm"
              variant="secondary"
              onClick={requestCurrentLocation}
            >
              <LocateFixed className="h-3.5 w-3.5" />
              Use Current Location
            </OmniButton>
            <OmniButton
              size="sm"
              onClick={() => compareM.mutate()}
              disabled={compareM.isPending}
            >
              <Navigation className="h-3.5 w-3.5" />
              {compareM.isPending ? "Calculating..." : "Compare Routes"}
            </OmniButton>
          </div>
        </header>
      </OmniReveal>

      {statusBanner && (
        <OmniStateBanner
          kind="success"
          title={statusBanner}
          description="Synced with OmniTransit."
        />
      )}
      {geoStatus && (
        <OmniStateBanner
          kind="empty"
          title="Location Permission"
          description={geoStatus}
        />
      )}

      {/* Map-First Workspace + Route Planner */}
      <OmniBentoGrid>
        <OmniCard className="md:col-span-6 xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
                MapLibre GL · OpenStreetMap
              </p>
              <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
                Interactive Route Canvas
              </h2>
            </div>
            <span className="rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-2.5 py-1 text-[10px] text-[var(--omni-text-muted)]">
              © OpenStreetMap contributors
            </span>
          </div>

          <div className="relative h-64 overflow-hidden rounded-[16px] border border-[var(--omni-border)] bg-[var(--omni-surface-elevated)]">
            <div ref={mapContainerRef} className="absolute inset-0 opacity-75" />
            {/* Animated Route Drawing Overlay */}
            <svg
              viewBox="0 0 400 180"
              className="pointer-events-none relative z-10 h-full w-full"
              aria-label="Animated route path"
            >
              <motion.path
                d="M 55 130 Q 200 35 345 65"
                fill="none"
                stroke={MODE_META[selectedMode]?.color || "#7265E8"}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="6 4"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
              <circle cx="55" cy="130" r="7" fill="#268E82" />
              <circle cx="345" cy="65" r="7" fill="#7265E8" />
            </svg>
            <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface)]/90 px-3 py-2 text-xs backdrop-blur-sm">
              <span className="truncate font-medium text-[var(--omni-text-primary)]">
                {originLabel} → {destLabel}
              </span>
              <span className="omni-tabular text-[11px] text-[var(--omni-text-muted)]">
                {originLat}, {originLon} → {destLat}, {destLon}
              </span>
            </div>
          </div>

          {/* Provider Honesty Strip */}
          {providersQ.data?.data && (
            <div className="flex flex-wrap gap-2 text-[11px]">
              {Object.entries(providersQ.data.data).map(([key, info]) => (
                <span
                  key={key}
                  className="rounded-full border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-2.5 py-1 text-[var(--omni-text-secondary)]"
                >
                  {info.provider}: <strong>{info.status}</strong>
                </span>
              ))}
            </div>
          )}
        </OmniCard>

        {/* Origin / Destination + Location Search */}
        <OmniCard className="md:col-span-6 xl:col-span-5 space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--omni-text-muted)]">
              Origin · Destination · Event Link
            </p>
            <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
              Journey Parameters
            </h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQ.trim()) searchM.mutate(searchQ.trim());
            }}
            className="flex items-end gap-2"
          >
            <div className="flex-1">
              <OmniTextField
                label="Search Location"
                placeholder="Search saved or OSM places..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>
            <OmniButton type="submit" size="sm" variant="secondary">
              <Search className="h-3.5 w-3.5" />
              Find
            </OmniButton>
          </form>

          {searchResults && (
            <div className="space-y-1.5 rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] p-2.5 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-[var(--omni-text-muted)]">
                Provider: {searchResults.provider_status} · {searchResults.provider_note}
              </p>
              {[...searchResults.saved_matches, ...searchResults.provider_results].map(
                (m, idx) => (
                  <button
                    key={`${m.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      setDestLabel(m.label);
                      if (m.latitude != null) setDestLat(String(m.latitude));
                      if (m.longitude != null) setDestLon(String(m.longitude));
                    }}
                    className="omni-focus-ring flex w-full items-center justify-between rounded px-2 py-1 text-left hover:bg-[var(--omni-surface)]"
                  >
                    <span className="truncate">{m.label}</span>
                    <span className="rounded bg-[var(--omni-accent-soft)] px-1.5 py-0.5 text-[10px] text-[var(--omni-accent-contrast)]">
                      {m.data_freshness}
                    </span>
                  </button>
                )
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <OmniTextField
              label="Origin"
              value={originLabel}
              onChange={(e) => setOriginLabel(e.target.value)}
            />
            <OmniTextField
              label="Lat"
              value={originLat}
              onChange={(e) => setOriginLat(e.target.value)}
            />
            <OmniTextField
              label="Lon"
              value={originLon}
              onChange={(e) => setOriginLon(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <OmniTextField
              label="Destination"
              value={destLabel}
              onChange={(e) => setDestLabel(e.target.value)}
            />
            <OmniTextField
              label="Lat"
              value={destLat}
              onChange={(e) => setDestLat(e.target.value)}
            />
            <OmniTextField
              label="Lon"
              value={destLon}
              onChange={(e) => setDestLon(e.target.value)}
            />
          </div>

          <OmniSelect
            label="Link OmniPlan Event (Departure Planning)"
            value={selectedEventId}
            onValueChange={setSelectedEventId}
            options={[
              { value: "", label: "No linked event" },
              ...events.map((ev) => ({
                value: ev.id,
                label: `${ev.title} (${ev.starts_at.slice(0, 10)})`,
              })),
            ]}
          />
        </OmniCard>
      </OmniBentoGrid>

      {/* Route Comparison & Cross-Module Intelligence */}
      {compareData && (
        <section className="space-y-4">
          <OmniConnect
            source="OmniTransit"
            target="OmniPlan · OmniStudio · OmniFinance · OP AI"
            active={compareM.isPending}
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {compareData.routes.map((r) => {
              const meta = MODE_META[r.mode];
              const isUnavailable = r.status === "unavailable";
              return (
                <div
                  key={r.mode}
                  onClick={() => !isUnavailable && setSelectedMode(r.mode)}
                  className={`cursor-pointer rounded-[16px] border p-4 transition-colors ${
                    selectedMode === r.mode && !isUnavailable
                      ? "border-[var(--omni-accent)] bg-[var(--omni-surface-elevated)]"
                      : "border-[var(--omni-border)] bg-[var(--omni-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-sm font-bold text-[var(--omni-text-primary)]">
                      <span style={{ color: meta.color }}>{meta.icon}</span>
                      {meta.label}
                    </span>
                    <span className="rounded-full bg-[var(--omni-surface-subtle)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--omni-text-muted)]">
                      {r.data_freshness}
                    </span>
                  </div>

                  {isUnavailable ? (
                    <div className="mt-3 flex items-start gap-2 text-xs text-[var(--omni-text-muted)]">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E99B62]" />
                      <span>{r.cost_assumptions}</span>
                    </div>
                  ) : (
                    <>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="omni-tabular font-display text-xl font-bold text-[var(--omni-text-primary)]">
                          {r.duration_minutes} min
                        </span>
                        <span className="omni-tabular text-xs text-[var(--omni-text-secondary)]">
                          {r.distance_km} km · ₹{((r.estimated_cost_minor || 0) / 100).toFixed(0)}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-[var(--omni-text-muted)]">
                        {r.cost_assumptions}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <OmniButton
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            saveJourneyM.mutate(r);
                          }}
                        >
                          Save Journey
                        </OmniButton>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* OmniMorph Route Mode Explorer */}
          <OmniCard className="space-y-3">
            <h2 className="font-display text-sm font-bold text-[var(--omni-text-primary)]">
              Mode Trade-Off Explorer (OmniMorph)
            </h2>
            <OmniMorph
              items={compareData.routes.map((r) => ({
                id: r.mode,
                title: MODE_META[r.mode].label,
                subtitle:
                  r.status === "unavailable"
                    ? "Unavailable"
                    : `${r.duration_minutes} min · ${r.distance_km} km · ${r.data_freshness}`,
                accentHex: MODE_META[r.mode].color,
                detail: r.cost_assumptions,
              }))}
            />
          </OmniCard>

          {/* Environmental, Event, Finance & OP AI Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <OmniWeather
                condition={weatherCond}
                tempC={Math.round(compareData.weather.temperature_c)}
              />
              <p className="text-[11px] text-[var(--omni-text-muted)]">
                Freshness: <strong>{compareData.weather.data_freshness}</strong> ·{" "}
                {compareData.weather.advisories[0]}
              </p>
            </div>

            <OmniCard className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Shirt className="h-4 w-4 text-[#7265E8]" />
                OmniStudio Weather Outfit
              </div>
              {compareData.outfit_suggestion ? (
                <>
                  <p className="text-xs font-medium text-[var(--omni-text-primary)]">
                    {compareData.outfit_suggestion.items.join(" + ")}
                  </p>
                  <p className="text-[11px] text-[var(--omni-text-muted)]">
                    {compareData.outfit_suggestion.explanation}
                  </p>
                </>
              ) : (
                <p className="text-[11px] text-[var(--omni-text-muted)]">
                  Add wardrobe items in OmniCloset for weather-aware styling.
                </p>
              )}
            </OmniCard>

            <OmniCard className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Wallet className="h-4 w-4 text-[#268E82]" />
                OmniFinance Impact
              </div>
              <p className="omni-tabular font-display text-lg font-bold text-[var(--omni-text-primary)]">
                ₹{(compareData.finance_impact.remaining_budget_minor / 100).toLocaleString()}
              </p>
              <p className="text-[11px] text-[var(--omni-text-muted)]">
                Remaining monthly budget (Drive est: ₹
                {(compareData.finance_impact.drive_cost_minor / 100).toFixed(0)})
              </p>
            </OmniCard>

            <OmniCard className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Sparkles className="h-4 w-4 text-[#E99B62]" />
                OP AI Route Summary
              </div>
              <p className="text-xs text-[var(--omni-text-secondary)]">
                {compareData.op_ai_explanation}
              </p>
            </OmniCard>
          </div>

          {compareData.event_plan && (
            <OmniCard className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--omni-text-primary)]">
                <Calendar className="h-4 w-4 text-[#7265E8]" />
                Event-Based Departure Timeline · {compareData.event_plan.event_title}
              </div>
              <OmniTimeline
                entries={[
                  {
                    id: "dep",
                    time: new Date(
                      compareData.event_plan.recommended_departure_at
                    ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                    title: "Recommended Departure (10 min buffer)",
                    category: `Via ${compareData.event_plan.assumed_mode}`,
                    accent: "teal",
                  },
                  {
                    id: "arr",
                    time: new Date(compareData.event_plan.starts_at).toLocaleTimeString(
                      [],
                      { hour: "2-digit", minute: "2-digit" }
                    ),
                    title: compareData.event_plan.event_title,
                    category: "OmniPlan Event Start",
                    accent: "violet",
                  },
                ]}
              />
            </OmniCard>
          )}
        </section>
      )}

      {/* Saved Locations & Journey History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <OmniCard className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Saved Locations
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newLocLabel.trim() && newLocAddr.trim()) saveLocM.mutate();
            }}
            className="grid gap-2 sm:grid-cols-2"
          >
            <OmniTextField
              label="Label"
              placeholder="Home / Office"
              value={newLocLabel}
              onChange={(e) => setNewLocLabel(e.target.value)}
            />
            <OmniTextField
              label="Address"
              placeholder="MG Road, Bengaluru"
              value={newLocAddr}
              onChange={(e) => setNewLocAddr(e.target.value)}
            />
            <div className="sm:col-span-2">
              <OmniButton
                type="submit"
                size="sm"
                disabled={!newLocLabel.trim() || !newLocAddr.trim()}
              >
                <Plus className="h-3.5 w-3.5" />
                Save Origin Coordinates
              </OmniButton>
            </div>
          </form>

          <div className="space-y-2">
            {savedLocations.length === 0 ? (
              <p className="text-xs text-[var(--omni-text-muted)]">
                No saved locations yet.
              </p>
            ) : (
              savedLocations.map((loc) => (
                <div
                  key={loc.id}
                  className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDestLabel(loc.label);
                      if (loc.latitude != null) setDestLat(String(loc.latitude));
                      if (loc.longitude != null) setDestLon(String(loc.longitude));
                    }}
                    className="omni-focus-ring flex items-center gap-2 text-left"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#268E82]" />
                    <span className="font-medium text-[var(--omni-text-primary)]">
                      {loc.label}
                    </span>
                    <span className="text-[var(--omni-text-muted)]">{loc.address}</span>
                  </button>
                  <OmniButton
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${loc.label}`}
                    onClick={() => deleteLocM.mutate(loc.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </OmniButton>
                </div>
              ))
            )}
          </div>
        </OmniCard>

        <OmniCard className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--omni-text-primary)]">
            Journey History
          </h2>
          <div className="space-y-2">
            {journeys.length === 0 ? (
              <p className="text-xs text-[var(--omni-text-muted)]">
                No journeys saved yet. Compare routes above to log one.
              </p>
            ) : (
              journeys.map((j) => (
                <div
                  key={j.id}
                  className="flex items-center justify-between rounded-[12px] border border-[var(--omni-border)] bg-[var(--omni-surface-subtle)] px-3 py-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--omni-text-primary)]">
                      {j.origin_label} → {j.destination_label}
                    </p>
                    <p className="omni-tabular text-[11px] text-[var(--omni-text-muted)]">
                      {j.mode} · {j.duration_minutes} min · {j.distance_km} km · ₹
                      {(j.estimated_cost_minor / 100).toFixed(0)} ({j.data_freshness})
                    </p>
                  </div>
                  <OmniButton
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete journey ${j.origin_label}`}
                    onClick={() => deleteJourneyM.mutate(j.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </OmniButton>
                </div>
              ))
            )}
          </div>
        </OmniCard>
      </div>
    </div>
  );
}
