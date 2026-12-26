// Lê datas exatas escritas no texto livre ("de 10 a 16 de março de 2027",
// "28 de março a 3 de abril", "10/03 a 16/03/2027") e devolve no mesmo formato
// que o calendário do questionário grava: "10/03/2027 a 16/03/2027".
const MONTHS = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const MONTH = `(${MONTHS.join("|")})`;
const DAY = "(\\d{1,2})(?:º|o)?";
const YEAR = "(?:\\s+(?:de\\s+)?(20\\d{2}))?";
const TO = "\\s*(?:a|ao|ate|ate o|ate dia|-|–)\\s*(?:dia\\s+)?";

const WORDS = new RegExp(
  `\\b${DAY}(?:\\s+de\\s+${MONTH}${YEAR})?${TO}${DAY}\\s+de\\s+${MONTH}${YEAR}\\b`,
);
const NUMBERS = new RegExp(
  `\\b(\\d{1,2})/(\\d{1,2})(?:/(20\\d{2}))?${TO}(\\d{1,2})/(\\d{1,2})(?:/(20\\d{2}))?\\b`,
);

function makeDate(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
}

function toBr(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(date.getUTCDate())}/${two(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

/** Devolve `undefined` quando não há um período completo, válido e futuro. */
export function parseDateRange(text: string, now: Date = new Date()): string | undefined {
  const plain = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  let parts: { d1: number; m1: number; y1?: number; d2: number; m2: number; y2?: number };
  const words = WORDS.exec(plain);
  const numbers = words ? null : NUMBERS.exec(plain);
  if (words) {
    const m2 = MONTHS.indexOf(words[5]!) + 1;
    parts = {
      d1: Number(words[1]),
      m1: words[2] ? MONTHS.indexOf(words[2]) + 1 : m2,
      d2: Number(words[4]),
      m2,
      ...(words[3] ? { y1: Number(words[3]) } : {}),
      ...(words[6] ? { y2: Number(words[6]) } : {}),
    };
  } else if (numbers) {
    parts = {
      d1: Number(numbers[1]),
      m1: Number(numbers[2]),
      d2: Number(numbers[4]),
      m2: Number(numbers[5]),
      ...(numbers[3] ? { y1: Number(numbers[3]) } : {}),
      ...(numbers[6] ? { y2: Number(numbers[6]) } : {}),
    };
  } else {
    return undefined;
  }

  const crossesYear = parts.m2 < parts.m1;
  const build = (startYear: number) => {
    const start = makeDate(startYear, parts.m1, parts.d1);
    const end = makeDate(parts.y2 ?? startYear + (crossesYear ? 1 : 0), parts.m2, parts.d2);
    return start && end ? { start, end } : null;
  };

  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const givenYear = parts.y1 ?? (parts.y2 ? parts.y2 - (crossesYear ? 1 : 0) : undefined);
  let range = build(givenYear ?? today.getUTCFullYear());
  // Sem ano no texto, vale a próxima vez que essas datas acontecem.
  if (range && givenYear === undefined && range.start < today) {
    range = build(today.getUTCFullYear() + 1);
  }
  if (!range || range.start < today || range.end < range.start) return undefined;
  return `${toBr(range.start)} a ${toBr(range.end)}`;
}
