import { useEffect, useState } from "react";
import praia from "@/assets/luna/luna-praia.webp";
import neve from "@/assets/luna/luna-neve.webp";
import mochileira from "@/assets/luna/luna-mochileira.webp";
import luxo from "@/assets/luna/luna-luxo.webp";
import pet from "@/assets/luna/luna-pet.webp";
import aeromoca from "@/assets/luna/luna-aeromoca.webp";
import resort from "@/assets/luna/luna-resort.webp";

export type SkinId = "aeromoca" | "praia" | "mochileira" | "luxo" | "pet" | "neve" | "resort";

export type SkinMeta = {
  src: string;
  label: string;
  /** Coordenadas percentuais (0..100) do centro do rosto na ilustração 3:4. */
  fx: number;
  fy: number;
};

export const SKINS: Record<SkinId, SkinMeta> = {
  aeromoca: { src: aeromoca, label: "Luna aeromoça", fx: 51, fy: 20 },
  praia: { src: praia, label: "Luna na praia", fx: 48, fy: 19 },
  mochileira: { src: mochileira, label: "Luna mochileira", fx: 49, fy: 20 },
  luxo: { src: luxo, label: "Luna em look de luxo", fx: 49, fy: 19 },
  pet: { src: pet, label: "Luna com seu pet", fx: 50, fy: 19 },
  neve: { src: neve, label: "Luna na neve", fx: 48, fy: 29 },
  resort: { src: resort, label: "Luna no resort", fx: 44, fy: 30 },
};

// Ordem de rotação quando nenhum tema se aplica.
const ORDER: SkinId[] = ["aeromoca", "praia", "mochileira", "luxo", "pet", "neve", "resort"];
const LAST_KEY = "luna:last-skin";

// Primeira regra que casar vence. Texto já vem sem acento e em minúsculas.
const RULES: Array<[SkinId, RegExp]> = [
  ["pet", /\bpet\b|cachorro|gato\b|\bcao\b/],
  [
    "neve",
    /neve|esqui|\bski\b|alpes|aurora|lapon|islandia|suica|canada|inverno|bariloche|ushuaia|chamonix|aspen/,
  ],
  ["resort", /resort|all inclusive|todo incluido|\bspa\b|descanso|maldivas|punta cana|cap cana/],
  [
    "praia",
    /praia|litoral|caribe|noronha|cancun|bahia|nordeste|maragogi|jericoacoara|\bilhas?\b|beach|verao|tropical|galinhas|florianopolis|trancoso|milagres|cartagena|santorini|grecia|amalfi|bali|tailandia/,
  ],
  [
    "mochileira",
    /mochil|trilha|aventura|trekking|camping|natureza|chapada|patagonia|ecoturismo|economic|machu|peru|atacama|nepal/,
  ],
  [
    "luxo",
    /luxo|premium|sofisticad|romantic|lua de mel|vinho|gastronomi|paris|veneza|toscana|italia|mendoza|kyoto|japao|monaco/,
  ],
];

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Skin que combina com o tema da viagem, ou null se nada casar. */
export function themedSkin(parts: Array<string | string[] | undefined | null>): SkinId | null {
  const text = normalize(
    parts
      .flatMap((p) => (Array.isArray(p) ? p : [p]))
      .filter((p): p is string => typeof p === "string")
      .join(" | "),
  );
  if (!text.trim()) return null;
  for (const [id, rule] of RULES) if (rule.test(text)) return id;
  return null;
}

/**
 * Escolhe a skin da Luna: a do tema da viagem quando há uma, senão a próxima
 * da fila de rotação (guardada no navegador), para que telas seguidas nunca
 * repitam a mesma skin.
 */
export function useLunaSkin(parts: Array<string | string[] | undefined | null> = []): SkinId {
  const themed = themedSkin(parts);
  const [fallback, setFallback] = useState<SkinId>("aeromoca");

  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_KEY) as SkinId | null;
      const idx = last ? ORDER.indexOf(last) : -1;
      const next = ORDER[(idx + 1) % ORDER.length] ?? "aeromoca";
      setFallback(next);
      window.localStorage.setItem(LAST_KEY, next);
    } catch {
      // sem localStorage (modo privado): fica na skin padrão
    }
  }, []);

  return themed ?? fallback;
}
