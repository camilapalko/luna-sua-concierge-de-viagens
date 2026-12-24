import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Car, ExternalLink, Footprints, Map as MapIcon, TrainFront } from "lucide-react";
import { getPlaceCoordinates } from "@/lib/trips.functions";
import { Button } from "@/components/ui/button";

const EMBED_KEY = import.meta.env["VITE_GOOGLE_MAPS_EMBED_KEY"] as string | undefined;

export type TripMapDay = { label: string; placeNames: string[] };
type TravelMode = "driving" | "walking" | "transit";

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

// Mapa interativo de rotas do roteiro via Google Maps Embed API:
// - Seleciona automaticamente o primeiro dia com rota (2+ paradas) para já
//   abrir desenhando o trajeto real na tela, mantendo também a aba "Geral".
// - Usa coordenadas exatas quando já estiverem em cache E faz fallback direto
//   para o nome qualificado do lugar ("Lugar, Cidade") na Maps Embed API,
//   garantindo que a rota SEMPRE seja desenhada em ordem cronológica mesmo
//   quando a tabela place_photos não tiver cache daquele ponto.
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

  useEffect(() => {
    setSelected(firstDayWithRoute >= 0 ? firstDayWithRoute : -1);
  }, [destination, firstDayWithRoute]);

  const activeNames = useMemo(() => {
    const raw = selected === -1 ? overviewNames : (days[selected]?.placeNames ?? []);
    return Array.from(new Set(raw.map((n) => n.trim()).filter(Boolean))).slice(0, 10);
  }, [selected, overviewNames, days]);

  const fetchCoords = useServerFn(getPlaceCoordinates);
  const { data: cachedCoords } = useQuery({
    queryKey: ["place-coordinates", activeNames],
    queryFn: () => fetchCoords({ data: { names: activeNames } }),
    enabled: Boolean(EMBED_KEY) && activeNames.length > 0,
    staleTime: 300_000,
  });

  // Mantém estritamente a ordem cronológica das paradas do dia: usa lat,lng se
  // existir no banco, ou o próprio nome "Lugar, Cidade" (que o Google Maps
  // Embed geocodifica nativamente em /v1/directions).
  const orderedEndpoints = useMemo(() => {
    const coordMap = new Map<string, string>();
    for (const row of cachedCoords ?? []) {
      coordMap.set(normalizePlaceKey(row.name), `${row.lat},${row.lng}`);
    }
    return activeNames.map((name) => {
      const hit = coordMap.get(normalizePlaceKey(name));
      if (hit) return hit;
      return destination && !name.includes(",") ? `${name}, ${destination}` : name;
    });
  }, [activeNames, cachedCoords, destination]);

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

  if (!EMBED_KEY) return null;

  let src: string;
  if (orderedEndpoints.length >= 2) {
    const origin = orderedEndpoints[0]!;
    const destinationPoint = orderedEndpoints[orderedEndpoints.length - 1]!;
    const waypoints = orderedEndpoints.slice(1, -1).join("|");
    const params = new URLSearchParams({
      key: EMBED_KEY,
      origin,
      destination: destinationPoint,
      mode: travelMode,
      language: "pt-BR",
    });
    if (waypoints) params.set("waypoints", waypoints);
    src = `https://www.google.com/maps/embed/v1/directions?${params.toString()}`;
  } else if (orderedEndpoints.length === 1) {
    const params = new URLSearchParams({
      key: EMBED_KEY,
      q: orderedEndpoints[0]!,
      zoom: "14",
      language: "pt-BR",
    });
    src = `https://www.google.com/maps/embed/v1/place?${params.toString()}`;
  } else {
    const params = new URLSearchParams({
      key: EMBED_KEY,
      q: destination,
      language: "pt-BR",
    });
    src = `https://www.google.com/maps/embed/v1/place?${params.toString()}`;
  }

  return (
    <section className="card-luna overflow-hidden p-0">
      <div className="space-y-3 p-6 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapIcon className="size-4 text-primary" />
            <h3 className="font-display text-xl font-normal">Mapa e rotas da viagem</h3>
          </div>

          {orderedEndpoints.length >= 2 && (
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
        </div>

        {days.length > 0 && (
          <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-0.5">
            <Button
              type="button"
              size="sm"
              variant={selected === -1 ? "default" : "outline"}
              className="shrink-0 rounded-full"
              onClick={() => setSelected(-1)}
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
                onClick={() => setSelected(index)}
              >
                {day.label}
              </Button>
            ))}
          </div>
        )}

        {activeNames.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            <p className="min-w-0 flex-1 leading-relaxed">
              <span className="text-foreground">
                {orderedEndpoints.length >= 2 ? "Trajeto: " : "Local: "}
              </span>
              {activeNames.map(shortPlaceLabel).join("  ->  ")}
            </p>
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 text-primary underline underline-offset-2 hover:opacity-85"
            >
              Abrir no Google Maps <ExternalLink className="size-3" />
            </a>
          </div>
        )}
      </div>

      <iframe
        key={src}
        title="Mapa e rota da viagem"
        className="h-84 w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        src={src}
      />
    </section>
  );
}
