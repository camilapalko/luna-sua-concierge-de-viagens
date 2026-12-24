import type { MessageRow, TripRow } from "@/lib/trips.functions";

const LIST_CACHE_KEY = "luna:offline:trips-list";
const TRIP_CACHE_PREFIX = "luna:offline:trip:";
const MAX_CACHED_TRIPS = 12;

export type CachedTripPayload = {
  trip: TripRow;
  messages: MessageRow[];
  savedAt: string;
};

export function saveOfflineTripsList(trips: TripRow[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LIST_CACHE_KEY,
      JSON.stringify({ trips: trips.slice(0, 30), savedAt: new Date().toISOString() }),
    );
  } catch {
    // ignora limite de armazenamento
  }
}

export function loadOfflineTripsList(): { trips: TripRow[]; savedAt: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LIST_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { trips?: TripRow[]; savedAt?: string };
    if (!Array.isArray(parsed.trips)) return null;
    return { trips: parsed.trips, savedAt: parsed.savedAt ?? "" };
  } catch {
    return null;
  }
}

export function saveOfflineTrip(trip: TripRow, messages: MessageRow[]): void {
  if (typeof window === "undefined") return;
  try {
    const payload: CachedTripPayload = {
      trip,
      messages,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${TRIP_CACHE_PREFIX}${trip.id}`, JSON.stringify(payload));

    // Limita a quantidade de roteiros salvos localmente para nunca estourar a cota do navegador
    const keys: Array<{ key: string; savedAt: string }> = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(TRIP_CACHE_PREFIX)) {
        try {
          const item = JSON.parse(window.localStorage.getItem(k) ?? "{}") as { savedAt?: string };
          keys.push({ key: k, savedAt: item.savedAt ?? "" });
        } catch {
          keys.push({ key: k, savedAt: "" });
        }
      }
    }
    if (keys.length > MAX_CACHED_TRIPS) {
      keys
        .sort((a, b) => a.savedAt.localeCompare(b.savedAt))
        .slice(0, keys.length - MAX_CACHED_TRIPS)
        .forEach((old) => window.localStorage.removeItem(old.key));
    }
  } catch {
    // ignora limite de armazenamento
  }
}

export function loadOfflineTrip(tripId: string): CachedTripPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${TRIP_CACHE_PREFIX}${tripId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedTripPayload;
    if (!parsed?.trip?.id || !Array.isArray(parsed.messages)) return null;
    return parsed;
  } catch {
    return null;
  }
}
