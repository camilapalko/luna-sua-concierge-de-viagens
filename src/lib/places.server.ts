// Busca fotos reais de lugares (hotéis, restaurantes) via Google Places API
// (New) e guarda o resultado em cache — tanto em banco (place_photos) quanto
// como arquivo no nosso próprio Storage, pra nunca reconsultar o Google pelo
// mesmo lugar duas vezes e pra nunca expor a API key do Google no HTML da
// página (o navegador do usuário só vê a URL do NOSSO storage).
//
// Server-only: usa a service role do Supabase e a chave do Google, nenhuma
// das duas pode vazar pro bundle do cliente.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const FOTO_MARKER = /\{\{FOTO:\s*([^}]+)\}\}/g;

function normalizeQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ").toLowerCase();
}

type PlaceLookup = { photoUrl: string; placeId: string; lat: number | null; lng: number | null };

async function fetchFromGoogle(query: string, apiKey: string): Promise<PlaceLookup | null> {
  const searchRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.location,places.photos",
    },
    body: JSON.stringify({ textQuery: query, maxResultCount: 1 }),
  });
  if (!searchRes.ok) return null;
  const searchData = (await searchRes.json()) as {
    places?: Array<{
      id?: string;
      location?: { latitude?: number; longitude?: number };
      photos?: Array<{ name?: string }>;
    }>;
  };
  const place = searchData.places?.[0];
  const photoName = place?.photos?.[0]?.name;
  if (!place?.id || !photoName) return null;

  const photoRes = await fetch(
    `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=640&key=${apiKey}`,
  );
  if (!photoRes.ok) return null;
  const contentType = photoRes.headers.get("content-type") ?? "image/jpeg";
  const bytes = new Uint8Array(await photoRes.arrayBuffer());

  const extension = contentType.includes("png") ? "png" : "jpg";
  const path = `${place.id}.${extension}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from("place-photos")
    .upload(path, bytes, { contentType, upsert: true });
  if (uploadError) return null;

  // Buckets públicos estão bloqueados neste projeto, então geramos uma URL
  // assinada de longa duração (10 anos) — ela continua sendo servida pelo
  // nosso próprio storage, sem expor nenhuma chave do Google.
  const { data: signed, error: signedError } = await supabaseAdmin.storage
    .from("place-photos")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signedError || !signed?.signedUrl) return null;

  return {
    photoUrl: signed.signedUrl,
    placeId: place.id,
    lat: place.location?.latitude ?? null,
    lng: place.location?.longitude ?? null,
  };
}

// Chamadas externas por foto nova: busca, imagem, envio ao Storage e URL assinada.
const CALLS_PER_NEW_PHOTO = 4;

// Resolve várias fotos de uma vez gastando o mínimo de chamadas externas: UMA
// leitura do cache e UMA gravação para o lote inteiro. O plano grátis da
// Cloudflare corta o pedido em 50 chamadas; o que passar de `maxNew` fica sem
// foto agora e é buscado na próxima vez.
export async function resolvePhotoUrls(
  rawQueries: string[],
  maxNew: number,
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  const apiKey = process.env["GOOGLE_MAPS_API_KEY"];
  const keys = Array.from(new Set(rawQueries.map(normalizeQuery).filter(Boolean)));
  if (!apiKey || keys.length === 0) return urls;

  const { data: cached } = await supabaseAdmin
    .from("place_photos")
    .select("query, photo_url")
    .in("query", keys);
  for (const row of cached ?? []) {
    if (row.photo_url && !/loremflickr\.com/i.test(row.photo_url)) {
      urls.set(row.query, row.photo_url);
    }
  }

  const missing = keys.filter((key) => !urls.has(key)).slice(0, Math.max(0, maxNew));
  const found = await Promise.all(
    missing.map(async (key) => ({
      key,
      result: await fetchFromGoogle(key, apiKey).catch(() => null),
    })),
  );
  const rows = found.flatMap(({ key, result }) => {
    if (!result) return [];
    urls.set(key, result.photoUrl);
    return [
      {
        query: key,
        google_place_id: result.placeId,
        photo_url: result.photoUrl,
        lat: result.lat,
        lng: result.lng,
      },
    ];
  });
  if (rows.length > 0) {
    const { error } = await supabaseAdmin
      .from("place_photos")
      .upsert(rows, { onConflict: "query" });
    if (error) console.error("place_photos: falha ao gravar cache", error.message);
  }
  return urls;
}

/** Quantas fotos novas cabem no pedido, dado o número de chamadas ainda livres. */
export function newPhotosWithin(callsLeft: number): number {
  return Math.max(0, Math.floor((callsLeft - 2) / CALLS_PER_NEW_PHOTO));
}

export function photoFor(urls: Map<string, string>, query: string): string {
  return urls.get(normalizeQuery(query)) ?? "";
}

// Troca cada marcador {{FOTO: Nome do Lugar, Cidade}} do roteiro por uma
// imagem markdown apenas quando há foto real verificada do local no Google
// Places. Quando não há foto confirmada, remove o marcador de forma limpa em
// vez de exibir foto aleatória de outro lugar. Nunca lança erro: foto é extra.
//
// Os marcadores {{LOCAL: ...}} não são resolvidos aqui: o mapa busca as
// coordenadas sob demanda, dia a dia (getPlaceCoordinates em trips.functions).
export async function resolvePlacePhotos(content: string, maxNew: number): Promise<string> {
  const names = Array.from(content.matchAll(FOTO_MARKER)).map((m) => m[1]!.trim());
  if (names.length === 0) return content;
  const urls = await resolvePhotoUrls(names, maxNew).catch(() => new Map<string, string>());
  return content
    .replace(FOTO_MARKER, (_match, name: string) => {
      const url = photoFor(urls, name);
      return url ? `![${name.trim()}](${url})` : "";
    })
    .replace(/\n{3,}/g, "\n\n");
}
