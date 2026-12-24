import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type * as Leaflet from "leaflet";
import {
  Car,
  Compass,
  ExternalLink,
  Footprints,
  Loader2,
  Map as MapIcon,
  Navigation,
  TrainFront,
} from "lucide-react";
import { getPlaceCoordinates } from "@/lib/trips.functions";
import { isMacroRegionDestination } from "@/lib/itinerary";
import { Button } from "@/components/ui/button";

const EMBED_KEY = import.meta.env["VITE_GOOGLE_MAPS_EMBED_KEY"] as string | undefined;

export type TripMapDay = { label: string; placeNames: string[] };
type TravelMode = "driving" | "walking" | "transit";
type MapProvider = "luna" | "google";

type GeocodedStop = {
  rawName: string;
  label: string;
  lat: number;
  lng: number;
};

type OsrmRouteResponse = {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      coordinates?: Array<[number, number]>;
    };
  }>;
  waypoints?: Array<{
    location?: [number, number];
    distance?: number;
  }>;
};

type RouteStats = {
  distanceKm: number;
  durationMinutes: number;
  hasAirOrSeaHop: boolean;
};

const TRAVEL_MODES: Array<{ id: TravelMode; label: string; icon: typeof Car }> = [
  { id: "driving", label: "Carro", icon: Car },
  { id: "walking", label: "A pé", icon: Footprints },
  { id: "transit", label: "Transporte", icon: TrainFront },
];

function shortPlaceLabel(place: string): string {
  return (place.split(",")[0] ?? place).trim();
}

function normalizePlaceKey(place: string): string {
  return place.trim().replace(/\s+/g, " ").toLowerCase();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Gera um arco curvo suave (quadratic Bezier) para trechos aéreos ou marítimos
// (ex.: Galés de Maragogi em alto-mar ou conexão Salvador -> Maceió).
function buildCurvedArc(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  steps = 28,
): Array<[number, number]> {
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const midLat = (from.lat + to.lat) / 2;
  const midLng = (from.lng + to.lng) / 2;
  const norm = Math.hypot(dLat, dLng) || 1;
  const bend = Math.min(0.22, Math.max(0.08, norm * 0.16));
  const ctrlLat = midLat - (dLng / norm) * norm * bend;
  const ctrlLng = midLng + (dLat / norm) * norm * bend;

  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lat = inv * inv * from.lat + 2 * inv * t * ctrlLat + t * t * to.lat;
    const lng = inv * inv * from.lng + 2 * inv * t * ctrlLng + t * t * to.lng;
    pts.push([lat, lng]);
  }
  return pts;
}

function formatDurationPt(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

// Em dias locais (ex.: Dia 8 saindo de Maragogi para Maceió e pegando voo até
// Guarulhos/SP), remove aeroportos distantes (> 350 km das demais paradas do dia)
// para que o mapa do dia foque no trajeto terrestre local sem dar zoom no país inteiro.
function pruneDistantFlightEndpointForDay(stops: GeocodedStop[]): GeocodedStop[] {
  if (stops.length < 3) return stops;
  const checkOutlier = (candidateIndex: number): boolean => {
    const candidate = stops[candidateIndex]!;
    if (!/\b(aeroporto|airport)\b/i.test(candidate.rawName)) return false;
    const others = stops.filter((_, idx) => idx !== candidateIndex);
    const minDist = Math.min(...others.map((o) => haversineKm(candidate, o)));
    return minDist > 350;
  };
  if (checkOutlier(stops.length - 1)) {
    return stops.slice(0, -1);
  }
  if (checkOutlier(0)) {
    return stops.slice(1);
  }
  return stops;
}

async function fetchOsrmCluster(
  cluster: GeocodedStop[],
  mode: TravelMode,
  signal: AbortSignal,
): Promise<{
  polylines: Array<Array<[number, number]>>;
  seaConnectors: Array<Array<[number, number]>>;
  distanceKm: number;
  durationMinutes: number;
  hasOffshoreSnap: boolean;
} | null> {
  if (cluster.length < 2) return null;
  const profile = mode === "walking" ? "foot" : "driving";
  const coordsParam = cluster.map((s) => `${s.lng.toFixed(6)},${s.lat.toFixed(6)}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordsParam}?overview=full&geometries=geojson`;

  const timeout = setTimeout(() => {}, 4500);
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const json = (await res.json()) as OsrmRouteResponse;
    const route = json.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (json.code !== "Ok" || !coords || coords.length < 2) return null;

    const roadLine: Array<[number, number]> = coords.map(([lng, lat]) => [lat, lng]);
    const seaConnectors: Array<Array<[number, number]>> = [];
    let hasOffshoreSnap = false;

    // Se alguma parada fica no mar/ilha/trilha distante do asfalto (> 450m do ponto
    // onde o OSRM encostou na rua, ex.: Galés de Maragogi), liga o pino ao píer com
    // arco pontilhado dourado para não deixar o pino desconectado da rota!
    json.waypoints?.forEach((wp, idx) => {
      const stop = cluster[idx];
      if (!stop || !wp.location || (wp.distance ?? 0) <= 450) return;
      hasOffshoreSnap = true;
      const snapped = { lat: wp.location[1], lng: wp.location[0] };
      seaConnectors.push(buildCurvedArc(stop, snapped, 18));
    });

    const rawDurationMin = (route?.duration ?? 0) / 60;
    const adjustedMinutes = mode === "transit" ? rawDurationMin * 1.25 : rawDurationMin;

    return {
      polylines: [roadLine],
      seaConnectors,
      distanceKm: (route?.distance ?? 0) / 1000,
      durationMinutes: adjustedMinutes,
      hasOffshoreSnap,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function TripMap({
  destination,
  overviewNames,
  days,
}: {
  destination: string;
  overviewNames: string[];
  days: TripMapDay[];
}) {
  const firstDayWithRoute = useMemo(() => days.findIndex((d) => d.placeNames.length >= 2), [days]);

  const [selected, setSelected] = useState<number>(() =>
    firstDayWithRoute >= 0 ? firstDayWithRoute : -1,
  );
  const [travelMode, setTravelMode] = useState<TravelMode>("driving");
  const [provider, setProvider] = useState<MapProvider>("luna");
  const [focusedStop, setFocusedStop] = useState<number | null>(null);
  const [routeStats, setRouteStats] = useState<RouteStats | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const mapInstanceRef = useRef<Leaflet.Map | null>(null);
  const routeLayerRef = useRef<Leaflet.LayerGroup | null>(null);
  const markersRef = useRef<Leaflet.Marker[]>([]);

  useEffect(() => {
    setSelected(firstDayWithRoute >= 0 ? firstDayWithRoute : -1);
    setFocusedStop(null);
  }, [destination, firstDayWithRoute]);

  const activeNames = useMemo(() => {
    const raw = selected === -1 ? overviewNames : (days[selected]?.placeNames ?? []);
    const unique = Array.from(new Set(raw.map((n) => n.trim()).filter(Boolean))).slice(0, 10);
    if (unique.length > 0) return unique;
    return destination ? [destination] : [];
  }, [selected, overviewNames, days, destination]);

  const fetchCoords = useServerFn(getPlaceCoordinates);
  const { data: cachedCoords, isFetching: isGeocoding } = useQuery({
    queryKey: ["place-coordinates-v2", activeNames],
    queryFn: () => fetchCoords({ data: { names: activeNames } }),
    enabled: activeNames.length > 0,
    staleTime: 300_000,
  });

  const resolvedStops = useMemo<GeocodedStop[]>(() => {
    const coordMap = new Map<string, { lat: number; lng: number }>();
    for (const row of cachedCoords ?? []) {
      coordMap.set(normalizePlaceKey(row.name), { lat: row.lat, lng: row.lng });
    }
    const list: GeocodedStop[] = [];
    for (const rawName of activeNames) {
      const fullKey = normalizePlaceKey(rawName);
      const baseKey = rawName.includes(",")
        ? normalizePlaceKey(rawName.slice(0, rawName.indexOf(",")))
        : "";
      const hit = coordMap.get(fullKey) ?? (baseKey ? coordMap.get(baseKey) : undefined);
      if (hit) {
        list.push({
          rawName,
          label: shortPlaceLabel(rawName),
          lat: hit.lat,
          lng: hit.lng,
        });
      }
    }
    return selected >= 0 ? pruneDistantFlightEndpointForDay(list) : list;
  }, [activeNames, cachedCoords, selected]);

  const visibleStopLabels = useMemo(() => {
    if (resolvedStops.length > 0) return resolvedStops.map((s) => s.label);
    return activeNames.map(shortPlaceLabel);
  }, [resolvedStops, activeNames]);

  const orderedEndpoints = useMemo(() => {
    if (resolvedStops.length > 0) {
      return resolvedStops.map((s) => `${s.lat},${s.lng}`);
    }
    const canAppendDest = Boolean(destination) && !isMacroRegionDestination(destination);
    return activeNames.map((name) =>
      canAppendDest && destination && !name.includes(",") ? `${name}, ${destination}` : name,
    );
  }, [resolvedStops, activeNames, destination]);

  const externalMapsUrl = useMemo(() => {
    if (orderedEndpoints.length >= 2) {
      const params = new URLSearchParams({
        api: "1",
        origin: orderedEndpoints[0]!,
        destination: orderedEndpoints[orderedEndpoints.length - 1]!,
        travelmode: travelMode,
      });
      const wp = orderedEndpoints.slice(1, -1).join("|");
      if (wp) params.set("waypoints", wp);
      return `https://www.google.com/maps/dir/?${params.toString()}`;
    }
    const query = orderedEndpoints[0] ?? destination;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }, [orderedEndpoints, travelMode, destination]);

  const googleEmbedSrc = useMemo(() => {
    if (!EMBED_KEY) return null;
    if (orderedEndpoints.length >= 2) {
      const params = new URLSearchParams({
        key: EMBED_KEY,
        origin: orderedEndpoints[0]!,
        destination: orderedEndpoints[orderedEndpoints.length - 1]!,
        mode: travelMode,
        language: "pt-BR",
      });
      const waypoints = orderedEndpoints.slice(1, -1).join("|");
      if (waypoints) params.set("waypoints", waypoints);
      return `https://www.google.com/maps/embed/v1/directions?${params.toString()}`;
    }
    const params = new URLSearchParams({
      key: EMBED_KEY,
      q: orderedEndpoints[0] ?? destination,
      language: "pt-BR",
    });
    if (orderedEndpoints.length === 1) params.set("zoom", "14");
    return `https://www.google.com/maps/embed/v1/place?${params.toString()}`;
  }, [orderedEndpoints, travelMode, destination]);

  // Inicializa e desenha o mapa interativo Leaflet com pinos numerados + rotas reais OSRM
  useEffect(() => {
    if (provider !== "luna") return;
    const container = mapContainerRef.current;
    if (!container) return;

    const abortController = new AbortController();
    let cancelled = false;

    async function renderInteractiveRoute() {
      const L = leafletRef.current ?? (await import("leaflet"));
      if (cancelled || !mapContainerRef.current) return;
      leafletRef.current = L;

      let map = mapInstanceRef.current;
      if (!map) {
        map = L.map(mapContainerRef.current, {
          zoomControl: true,
          scrollWheelZoom: false,
          attributionControl: true,
        }).setView([-14.235, -51.925], 4);

        L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
          attribution: "&copy; OpenStreetMap &copy; CARTO",
          subdomains: "abcd",
          maxZoom: 19,
        }).addTo(map);

        routeLayerRef.current = L.layerGroup().addTo(map);
        mapInstanceRef.current = map;
      }

      const layerGroup = routeLayerRef.current;
      if (!layerGroup) return;
      layerGroup.clearLayers();
      markersRef.current = [];
      setRouteStats(null);

      if (resolvedStops.length === 0) return;

      // 1) Pinos numerados em ordem cronológica (1, 2, 3...)
      resolvedStops.forEach((stop, idx) => {
        const isEndpoint =
          idx === 0 || (resolvedStops.length > 1 && idx === resolvedStops.length - 1);
        const icon = L.divIcon({
          className: "luna-map-pin-wrapper",
          iconSize: isEndpoint ? [34, 34] : [30, 30],
          iconAnchor: isEndpoint ? [17, 17] : [15, 15],
          popupAnchor: [0, -16],
          html: `<div class="luna-map-pin ${isEndpoint ? "luna-map-pin--endpoint" : ""}">${idx + 1}</div>`,
        });

        const singleStopUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.lat},${stop.lng}`)}`;
        const popupHtml = `
          <div style="min-width:150px">
            <div style="font-size:10px;letter-spacing:0.08em;text-transform:uppercase;color:#4A819A">
              Parada ${idx + 1} de ${resolvedStops.length}
            </div>
            <div style="margin-top:2px;font-size:13px;color:#1A2240">${escapeHtml(stop.label)}</div>
            <a href="${singleStopUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:11px;color:#4A819A;text-decoration:underline">
              Abrir local no Google Maps
            </a>
          </div>
        `;

        const marker = L.marker([stop.lat, stop.lng], { icon, zIndexOffset: 1000 - idx }).bindPopup(
          popupHtml,
        );
        marker.on("click", () => setFocusedStop(idx));
        marker.addTo(layerGroup);
        markersRef.current.push(marker);
      });

      // Ajusta câmera para enquadrar todas as paradas da rota
      if (resolvedStops.length === 1) {
        map.setView([resolvedStops[0]!.lat, resolvedStops[0]!.lng], 14, { animate: false });
        return;
      }

      const bounds = L.latLngBounds(resolvedStops.map((s) => [s.lat, s.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 15, animate: false });

      // 2) Desenha conectores curvos provisórios na hora (feedback visual instantâneo)
      const fallbackGroup = L.layerGroup().addTo(layerGroup);
      for (let i = 0; i < resolvedStops.length - 1; i++) {
        const arc = buildCurvedArc(resolvedStops[i]!, resolvedStops[i + 1]!, 22);
        L.polyline(arc, {
          color: "#4A819A",
          weight: 3,
          opacity: 0.55,
          dashArray: "6 8",
        }).addTo(fallbackGroup);
      }

      // 3) Separa trechos terrestres locais (<= 240 km) de saltos aéreos/intermunicipais (> 240 km)
      const landClusters: GeocodedStop[][] = [];
      const airArcs: Array<{ from: GeocodedStop; to: GeocodedStop; km: number }> = [];
      let currentCluster: GeocodedStop[] = [resolvedStops[0]!];

      for (let i = 1; i < resolvedStops.length; i++) {
        const prev = resolvedStops[i - 1]!;
        const curr = resolvedStops[i]!;
        const gapKm = haversineKm(prev, curr);
        if (gapKm > 240) {
          if (currentCluster.length >= 2) landClusters.push(currentCluster);
          airArcs.push({ from: prev, to: curr, km: gapKm });
          currentCluster = [curr];
        } else {
          currentCluster.push(curr);
        }
      }
      if (currentCluster.length >= 2) landClusters.push(currentCluster);

      const clusterResults = await Promise.all(
        landClusters.map(async (cluster) => ({
          cluster,
          result: await fetchOsrmCluster(cluster, travelMode, abortController.signal),
        })),
      );

      if (cancelled || abortController.signal.aborted) return;
      layerGroup.removeLayer(fallbackGroup);

      let totalKm = 0;
      let totalMinutes = 0;
      let hasAirOrSeaHop = airArcs.length > 0;
      const allBoundsPoints: Array<[number, number]> = resolvedStops.map((s) => [s.lat, s.lng]);

      // Desenha rotas reais pelas ruas (ou arco curvo elegante se OSRM não alcançar uma ilha)
      for (const { cluster, result } of clusterResults) {
        if (result) {
          totalKm += result.distanceKm;
          totalMinutes += result.durationMinutes;
          if (result.hasOffshoreSnap) hasAirOrSeaHop = true;

          for (const roadLine of result.polylines) {
            allBoundsPoints.push(...roadLine);
            // Halo externo Navy Noturno para contraste editorial
            L.polyline(roadLine, {
              color: "#1A2240",
              weight: 6.5,
              opacity: 0.28,
              lineCap: "round",
              lineJoin: "round",
            }).addTo(layerGroup);
            // Linha principal Serenity Blue
            L.polyline(roadLine, {
              color: "#4A819A",
              weight: 4,
              opacity: 0.95,
              lineCap: "round",
              lineJoin: "round",
            }).addTo(layerGroup);
          }

          for (const seaArc of result.seaConnectors) {
            L.polyline(seaArc, {
              color: "#C9A84C",
              weight: 3,
              opacity: 0.92,
              dashArray: "6 7",
            }).addTo(layerGroup);
          }
        } else {
          hasAirOrSeaHop = true;
          for (let i = 0; i < cluster.length - 1; i++) {
            totalKm += haversineKm(cluster[i]!, cluster[i + 1]!);
            const arc = buildCurvedArc(cluster[i]!, cluster[i + 1]!, 24);
            L.polyline(arc, {
              color: "#4A819A",
              weight: 3.5,
              opacity: 0.88,
              dashArray: "7 7",
            }).addTo(layerGroup);
          }
        }
      }

      // Desenha conexões aéreas/regionais longas em dourado pontilhado
      for (const hop of airArcs) {
        totalKm += hop.km;
        const arc = buildCurvedArc(hop.from, hop.to, 32);
        L.polyline(arc, {
          color: "#C9A84C",
          weight: 3,
          opacity: 0.9,
          dashArray: "8 8",
        }).addTo(layerGroup);
      }

      if (allBoundsPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(allBoundsPoints), {
          padding: [44, 44],
          maxZoom: 15,
          animate: false,
        });
      }

      if (totalKm > 0) {
        setRouteStats({
          distanceKm: totalKm,
          durationMinutes: totalMinutes,
          hasAirOrSeaHop,
        });
      }
    }

    void renderInteractiveRoute();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [provider, resolvedStops, travelMode]);

  // Destrói a instância do Leaflet ao trocar para o iframe do Google ou desmontar o componente
  useEffect(() => {
    if (provider !== "luna" && mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
      markersRef.current = [];
    }
  }, [provider]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        routeLayerRef.current = null;
        markersRef.current = [];
      }
    };
  }, []);

  useEffect(() => {
    markersRef.current.forEach((marker, idx) => {
      const pinEl = marker.getElement()?.querySelector(".luna-map-pin");
      if (!pinEl) return;
      pinEl.classList.toggle("luna-map-pin--active", focusedStop === idx);
    });
  }, [focusedStop, resolvedStops]);

  function handleFocusStop(index: number) {
    setFocusedStop(index);
    if (provider !== "luna") setProvider("luna");
    const stop = resolvedStops[index];
    const map = mapInstanceRef.current;
    const marker = markersRef.current[index];
    if (stop && map) {
      map.flyTo([stop.lat, stop.lng], Math.max(map.getZoom(), 15), { duration: 0.65 });
      marker?.openPopup();
    }
  }

  return (
    <section className="card-luna overflow-hidden p-0">
      <div className="space-y-3.5 p-6 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <MapIcon className="size-4 text-primary" />
            <h3 className="font-display text-xl font-normal">Mapa e rotas da viagem</h3>
            {routeStats && provider === "luna" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/35 bg-[#F9F5EF] px-2.5 py-0.5 text-xs text-[#1A2240]">
                <Navigation className="size-3 text-[#4A819A]" />
                {routeStats.distanceKm < 10
                  ? `${routeStats.distanceKm.toFixed(1).replace(".", ",")} km`
                  : `${Math.round(routeStats.distanceKm)} km`}
                {routeStats.durationMinutes > 0 && !routeStats.hasAirOrSeaHop
                  ? ` · ~${formatDurationPt(routeStats.durationMinutes)}`
                  : routeStats.hasAirOrSeaHop
                    ? " · rota mista"
                    : ""}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {visibleStopLabels.length >= 2 && (
              <div
                role="group"
                aria-label="Modo de deslocamento da rota"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 p-1"
              >
                {TRAVEL_MODES.map((m) => {
                  const active = travelMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTravelMode(m.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition ${
                        active
                          ? "bg-primary text-primary-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <m.icon className="size-3" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {EMBED_KEY && (
              <div
                role="group"
                aria-label="Visualização do mapa"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 p-1"
              >
                <button
                  type="button"
                  onClick={() => setProvider("luna")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition ${
                    provider === "luna"
                      ? "bg-[#1A2240] text-[#F9F5EF]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Compass className="size-3" />
                  <span>Rotas</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProvider("google")}
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs transition ${
                    provider === "google"
                      ? "bg-[#1A2240] text-[#F9F5EF]"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Google
                </button>
              </div>
            )}
          </div>
        </div>

        {days.length > 0 && (
          <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-0.5">
            <Button
              type="button"
              size="sm"
              variant={selected === -1 ? "default" : "outline"}
              className="shrink-0 rounded-full"
              onClick={() => {
                setSelected(-1);
                setFocusedStop(null);
              }}
            >
              Visão geral
            </Button>
            {days.map((day, index) => (
              <Button
                key={day.label + index}
                type="button"
                size="sm"
                variant={selected === index ? "default" : "outline"}
                className="shrink-0 rounded-full"
                onClick={() => {
                  setSelected(index);
                  setFocusedStop(null);
                }}
              >
                {day.label}
              </Button>
            ))}
          </div>
        )}

        {visibleStopLabels.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-3">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
              {visibleStopLabels.map((label, idx) => {
                const isActive = focusedStop === idx;
                return (
                  <div key={`${label}-${idx}`} className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleFocusStop(idx)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition ${
                        isActive
                          ? "border-[#C9A84C] bg-[#1A2240] text-[#F9F5EF]"
                          : "border-border/80 bg-background/80 text-foreground hover:border-[#4A819A]/50"
                      }`}
                    >
                      <span
                        className={`inline-flex size-4 items-center justify-center rounded-full text-[10px] ${
                          isActive ? "bg-[#C9A84C] text-[#1A2240]" : "bg-[#1A2240] text-[#F9F5EF]"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="max-w-44 truncate">{label}</span>
                    </button>
                    {idx < visibleStopLabels.length - 1 && (
                      <span className="text-xs text-muted-foreground/70">&rarr;</span>
                    )}
                  </div>
                );
              })}
            </div>

            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-xs text-primary underline underline-offset-2 hover:opacity-85"
            >
              Abrir no Google Maps <ExternalLink className="size-3" />
            </a>
          </div>
        )}
      </div>

      {provider === "luna" ? (
        <div className="relative h-96 w-full border-t border-border/50">
          <div ref={mapContainerRef} className="luna-map-container h-full w-full" />
          {isGeocoding && resolvedStops.length === 0 && (
            <div className="absolute inset-0 z-[500] flex items-center justify-center gap-2 bg-[#F9F5EF]/80 text-xs text-muted-foreground backdrop-blur-xs">
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Traçando paradas da rota...</span>
            </div>
          )}
        </div>
      ) : googleEmbedSrc ? (
        <iframe
          key={googleEmbedSrc}
          title="Mapa e rota da viagem"
          className="h-96 w-full border-0 border-t border-border/50"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src={googleEmbedSrc}
        />
      ) : null}
    </section>
  );
}
