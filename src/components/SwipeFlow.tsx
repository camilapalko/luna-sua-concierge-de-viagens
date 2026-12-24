import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MapPin, Pencil } from "lucide-react";
import { SwipeDiscover } from "@/components/SwipeDiscover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resolveTripCities } from "@/lib/discover.functions";

function splitManualCities(raw: string): string[] {
  return raw
    .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 4);
}

// Roda um baralho de atrações por cidade específica, lendo primeiro as cidades
// reais escolhidas na conversa com a Luna (para nunca puxar atrações genéricas
// de um continente inteiro como "Europa") e permitindo editar o local na hora.
export function SwipeFlow({
  tripId,
  cities: initialCities,
  broadDestination,
  interests,
  days,
  onDone,
  onCancel,
}: {
  tripId?: string;
  cities?: string[] | null;
  broadDestination?: string;
  interests?: string[];
  days?: string;
  onDone: (liked: string[]) => void;
  onCancel: () => void;
}) {
  const resolveCities = useServerFn(resolveTripCities);
  const [resolvedCities, setResolvedCities] = useState<string[] | null>(
    tripId ? null : (initialCities ?? (broadDestination ? [broadDestination] : [])),
  );
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationDraft, setLocationDraft] = useState("");
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState<string[]>([]);

  useEffect(() => {
    if (!tripId) return;
    let alive = true;
    resolveCities({ data: { tripId } })
      .then((res) => {
        if (!alive) return;
        if (res.cities.length > 0) {
          setResolvedCities(res.cities);
          setEditingLocation(false);
        } else if (initialCities && initialCities.length > 0) {
          setResolvedCities(initialCities);
          setEditingLocation(false);
        } else {
          setResolvedCities([]);
          setEditingLocation(true);
        }
      })
      .catch(() => {
        if (!alive) return;
        if (initialCities && initialCities.length > 0) {
          setResolvedCities(initialCities);
        } else {
          setResolvedCities([]);
          setEditingLocation(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [tripId, resolveCities, initialCities]);

  if (resolvedCities === null) {
    return (
      <div className="mx-auto flex w-full max-w-sm flex-col items-center justify-center gap-2 rounded-3xl border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span>Identificando as cidades da sua rota…</span>
      </div>
    );
  }

  if (editingLocation || resolvedCities.length === 0) {
    return (
      <div className="mx-auto w-full max-w-sm space-y-3 rounded-3xl border border-[#C9A84C]/35 bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm text-foreground">Qual cidade ou região você vai visitar?</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Assim mostro apenas atrações reais dos lugares da sua rota
              {broadDestination ? ` em ${broadDestination}` : ""}.
            </p>
          </div>
          <button
            type="button"
            className="text-xs text-muted-foreground underline"
            onClick={onCancel}
          >
            Fechar
          </button>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = splitManualCities(locationDraft);
            if (parsed.length === 0) return;
            setResolvedCities(parsed);
            setIndex(0);
            setAll([]);
            setEditingLocation(false);
          }}
        >
          <Input
            value={locationDraft}
            onChange={(e) => setLocationDraft(e.target.value)}
            placeholder="Ex: Roma, Florença"
            className="h-10 rounded-xl text-sm"
            autoFocus
          />
          <Button
            type="submit"
            size="sm"
            className="h-10 rounded-xl px-4"
            disabled={!locationDraft.trim()}
          >
            Ver cards
          </Button>
        </form>
      </div>
    );
  }

  const city = resolvedCities[index] ?? resolvedCities[0] ?? "";
  const isLast = index >= resolvedCities.length - 1;

  return (
    <div className="space-y-2">
      <div className="mx-auto flex w-full max-w-sm items-center justify-between px-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1 text-foreground/85">
          <MapPin className="size-3.5 text-primary" />
          Cards de: <span className="text-primary">{resolvedCities.join(" · ")}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setLocationDraft(resolvedCities.join(", "));
            setEditingLocation(true);
          }}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
        >
          <Pencil className="size-3" /> Trocar lugar
        </button>
      </div>

      <SwipeDiscover
        key={city}
        destination={city}
        {...(interests ? { interests } : {})}
        {...(days ? { days } : {})}
        {...(resolvedCities.length > 1
          ? { step: `Cidade ${index + 1} de ${resolvedCities.length}` }
          : {})}
        {...(isLast ? {} : { nextLabel: "Próxima cidade" })}
        onCancel={() => (all.length ? onDone(all) : onCancel())}
        onDone={(liked) => {
          const next = [...all, ...liked];
          if (isLast) onDone(next);
          else {
            setAll(next);
            setIndex(index + 1);
          }
        }}
      />
    </div>
  );
}
