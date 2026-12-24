import type { Itinerary } from "@/lib/itinerary";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toIcsDate(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}`;
}

function toIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function addUtcDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function parseStartDate(
  rawDates: unknown,
  linksMarkdown: string,
): {
  date: Date;
  usedFallbackDate: boolean;
} {
  const candidates: string[] = [];
  if (typeof rawDates === "string") candidates.push(rawDates);
  if (linksMarkdown) candidates.push(linksMarkdown);

  for (const text of candidates) {
    // Formato ISO AAAA-MM-DD (usado no campo dates do intake e em checkin= / d1= / ida=)
    const isoMatch = /\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/.exec(text);
    if (isoMatch) {
      const y = Number(isoMatch[1]);
      const m = Number(isoMatch[2]);
      const d = Number(isoMatch[3]);
      return {
        date: new Date(Date.UTC(y, m - 1, d)),
        usedFallbackDate: false,
      };
    }

    // Formato brasileiro DD/MM/AAAA
    const brMatch = /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(20\d{2})\b/.exec(text);
    if (brMatch) {
      const d = Number(brMatch[1]);
      const m = Number(brMatch[2]);
      const y = Number(brMatch[3]);
      return {
        date: new Date(Date.UTC(y, m - 1, d)),
        usedFallbackDate: false,
      };
    }
  }

  // Fallback: próxima segunda-feira quando a viagem ainda não tem data definida
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayOfWeek = todayUtc.getUTCDay(); // 0 = dom, 1 = seg
  const daysUntilMonday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  return {
    date: addUtcDays(todayUtc, daysUntilMonday),
    usedFallbackDate: true,
  };
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function slugify(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "viagem"
  );
}

/** Monta link oficial wa.me com mensagem pronta para compartilhar o roteiro no WhatsApp. */
export function buildWhatsAppShareUrl(destination: string, shareUrl: string): string {
  const cleanDest = destination.trim() || "nossa próxima viagem";
  const text = `Olha o roteiro completo para ${cleanDest} que planejei com a Luna:\n${shareUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Gera e baixa um arquivo `.ics` (iCalendar RFC 5545) compatível com
 * Google Agenda, Apple Calendar e Outlook, criando 1 evento por dia do roteiro.
 */
export function downloadItineraryIcs(
  itinerary: Itinerary,
  destination: string,
  rawDates?: unknown,
): { usedFallbackDate: boolean; startIso: string } {
  const { date: startDate, usedFallbackDate } = parseStartDate(rawDates, itinerary.links);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  const slug = slugify(destination);

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Luna Concierge de Viagens//Roteiro//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`Roteiro · ${destination}`)}`,
  ];

  itinerary.dias.forEach((day, index) => {
    const dayStart = addUtcDays(startDate, index);
    const dayEnd = addUtcDays(startDate, index + 1);
    const firstPlace = day.activities.flatMap((a) => a.places)[0] ?? destination;
    const activitiesText = day.activities.map((a) => `• ${a.text}`).join("\n");
    const description = activitiesText
      ? `${activitiesText}\n\nOrganizado pela Luna Concierge de Viagens`
      : "Roteiro organizado pela Luna Concierge de Viagens";

    lines.push(
      "BEGIN:VEVENT",
      `UID:luna-${slug}-dia-${index + 1}-${toIcsDate(dayStart)}@lunaviagens`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(dayStart)}`,
      `DTEND;VALUE=DATE:${toIcsDate(dayEnd)}`,
      `SUMMARY:${escapeIcsText(`${destination} · ${day.title}`)}`,
      `LOCATION:${escapeIcsText(firstPlace)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      "END:VEVENT",
    );
  });

  lines.push("END:VCALENDAR");

  const content = `${lines.join("\r\n")}\r\n`;
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `roteiro-${slug}-luna.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return { usedFallbackDate, startIso: toIsoDate(startDate) };
}
