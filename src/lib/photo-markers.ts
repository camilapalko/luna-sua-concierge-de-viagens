// Garante que o hotel e os restaurantes do roteiro tenham o marcador de foto.
// O prompt pede {{FOTO: Nome, Cidade}}, mas a IA às vezes esquece, e aí nenhuma
// foto era sequer procurada. Aqui o marcador que falta é criado a partir dos
// nomes em negrito da lista. Se o lugar não tiver foto real, resolvePlacePhotos
// remove o marcador, então nada quebra na tela.
const HAS_PHOTO = /\{\{FOTO:|!\[/;
const LIST_ITEM = /^(\s*[-*]\s+)\*\*([^*\n]{2,80})\*\*(.*)$/;
const LODGING_NAME =
  /\b(?:Hotel|Pousada|Resort|Hostel|Ibis|Mercure|Novotel)\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú0-9]|\b[A-ZÀ-Ú][\wÀ-ú]+\s+(?:Hotel|Resort|Hostel|Inn)\b/;
const NOT_A_PLACE =
  /^(di[aá]rias?|pre[cç]o|faixa|bairro|localiza|observa|dica|check|aten[cç]|importante|total|valor|destaque|per[ií]odo|endere[cç]o|estilo|cozinha|especialidade)/i;

function clean(value: string): string {
  return value
    .replace(/\([^)]*\)/g, "")
    .replace(/[*_{}[\]]/g, "")
    .replace(/[:.,;\s]+$/, "")
    .trim();
}

function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function markSection(body: string, destination: string, isLodging: boolean): string {
  if (HAS_PHOTO.test(body)) return body;
  let city = destination;
  return body
    .split("\n")
    .map((line) => {
      const heading = /^###\s+(.+)$/.exec(line);
      if (heading) {
        city = clean(heading[1]!) || destination;
        return line;
      }
      const item = LIST_ITEM.exec(line);
      if (!item) return line;
      const label = clean(item[2]!);
      if (!label || NOT_A_PLACE.test(label)) return line;

      let name = label;
      let place = city;
      // Só é cidade quando repete o destino ou quando o nome do hotel vem depois.
      const isCity =
        isLodging &&
        (plain(label) === plain(city) ||
          (!LODGING_NAME.test(label) && LODGING_NAME.test(item[3]!.slice(0, 60))));
      if (isCity) {
        // "- **Salvador:** Grande Hotel da Barra. Localizado..."
        place = label;
        name = clean(/^[\s:]*([^.;(\n]{3,80})/.exec(item[3]!)?.[1] ?? "")
          .split(/,| no bairro | em frente /)[0]!
          .trim();
      }
      if (name.length < 3 || NOT_A_PLACE.test(name)) return line;
      return `${line}\n\n  {{FOTO: ${name}, ${place}}}`;
    })
    .join("\n");
}

export function ensurePhotoMarkers(
  content: string,
  destination: string | null | undefined,
): string {
  const city = clean(destination ?? "");
  if (!city) return content;
  return content
    .split(/(?=^##\s)/m)
    .map((section) => {
      const title = plain(/^##\s+(.*)/.exec(section)?.[1] ?? "");
      if (title.includes("hospedagem")) return markSection(section, city, true);
      if (title.includes("restaurante")) return markSection(section, city, false);
      return section;
    })
    .join("");
}
