import { useEffect, useMemo, useState } from "react";
import {
  Plane,
  UtensilsCrossed,
  Camera,
  Car,
  BedDouble,
  Sparkles,
  FileText,
  ExternalLink,
  Lightbulb,
  Luggage,
  Download,
  CalendarPlus,
  Wallet,
  Loader2,
  Pencil,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { Markdown } from "@/components/Markdown";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { TripMap } from "@/components/TripMap";
import { downloadItineraryPdf } from "@/lib/itinerary-pdf";
import { downloadItineraryIcs } from "@/lib/itinerary-ics";
import { estimateItineraryBudget, formatBrl } from "@/lib/itinerary-budget";
import { toast } from "sonner";
import {
  extractLinks,
  extractSectionPlaceNames,
  isMacroRegionDestination,
  updateDaysInRawContent,
  type Itinerary,
  type ItineraryActivity,
  type ItineraryDay,
} from "@/lib/itinerary";
import {
  activityBookingUrl,
  extractSuggestedHotelActions,
  packingEssentialsAmazonUrl,
} from "@/lib/affiliates";

// Botão de download do roteiro em PDF — usa o MESMO objeto `itinerary` já
// parseado que alimenta a tela (ver src/lib/itinerary-pdf.ts). Fica isolado
// num componente próprio só pra controlar o estado de "gerando..." sem
// misturar com o resto da view.
function DownloadPdfButton({
  itinerary,
  destination,
}: {
  itinerary: Itinerary;
  destination: string;
}) {
  const [generating, setGenerating] = useState(false);

  async function handleDownload() {
    setGenerating(true);
    try {
      await downloadItineraryPdf(itinerary, destination);
    } catch {
      toast.error("Não consegui gerar o PDF agora. Tente de novo em instantes.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      className="rounded-xl"
      onClick={handleDownload}
      disabled={generating}
    >
      {generating ? (
        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
      ) : (
        <Download className="mr-1.5 size-3.5" />
      )}
      {generating ? "Gerando PDF..." : "Baixar PDF"}
    </Button>
  );
}

function DownloadCalendarButton({
  itinerary,
  destination,
  rawDates,
}: {
  itinerary: Itinerary;
  destination: string;
  rawDates?: unknown;
}) {
  if (itinerary.dias.length === 0) return null;

  function handleExport() {
    try {
      const { usedFallbackDate } = downloadItineraryIcs(itinerary, destination, rawDates);
      if (usedFallbackDate) {
        toast.success(
          "Arquivo da agenda baixado! Como as datas ainda estão em aberto, agendamos a partir da próxima segunda-feira.",
        );
      } else {
        toast.success("Arquivo baixado! Abra para importar no Google Agenda ou Apple Calendar.");
      }
    } catch {
      toast.error("Não consegui gerar o arquivo da agenda agora.");
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="rounded-xl bg-background/70"
      onClick={handleExport}
    >
      <CalendarPlus className="mr-1.5 size-3.5" />
      Salvar na Agenda
    </Button>
  );
}

const ICONS: Record<ItineraryActivity["kind"], typeof Plane> = {
  voo: Plane,
  refeicao: UtensilsCrossed,
  passeio: Camera,
  transporte: Car,
  hospedagem: BedDouble,
  outro: Sparkles,
};

function ChecklistBlock({ items, storageKey }: { items: string[]; storageKey: string }) {
  const fullKey = `luna:checklist:${storageKey}`;
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(fullKey);
      if (saved) {
        const parsed = JSON.parse(saved) as unknown;
        if (parsed && typeof parsed === "object") {
          setChecked(parsed as Record<string, boolean>);
          return;
        }
      }
    } catch {
      // ignora bloqueio de localStorage
    }
    setChecked({});
  }, [fullKey]);

  function updateChecked(updater: (prev: Record<string, boolean>) => Record<string, boolean>) {
    setChecked((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(fullKey, JSON.stringify(next));
      } catch {
        // ignora quota de localStorage
      }
      return next;
    });
  }

  if (items.length === 0) return <p className="text-sm text-muted-foreground">Sem itens.</p>;

  const doneCount = items.filter((item) => Boolean(checked[item])).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {doneCount} de {items.length} {items.length === 1 ? "item pronto" : "itens prontos"}
        </span>
        {doneCount > 0 && (
          <button
            type="button"
            onClick={() => updateChecked(() => ({}))}
            className="underline underline-offset-4 hover:text-foreground"
          >
            Limpar marcações
          </button>
        )}
      </div>
      <ul className="space-y-2">
        {items.map((item, index) => {
          const isDone = Boolean(checked[item]);
          return (
            <li key={item + index} className="flex items-start gap-3">
              <Checkbox
                id={`check-${storageKey}-${index}`}
                checked={isDone}
                onCheckedChange={(value) =>
                  updateChecked((prev) => ({ ...prev, [item]: value === true }))
                }
                className="mt-0.5"
              />
              <label
                htmlFor={`check-${storageKey}-${index}`}
                className={
                  isDone
                    ? "cursor-pointer text-sm text-muted-foreground line-through"
                    : "cursor-pointer text-sm text-foreground"
                }
              >
                {item}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-border/60 pt-3">
        <Button asChild size="sm" variant="secondary" className="rounded-xl">
          <a href={packingEssentialsAmazonUrl()} target="_blank" rel="noopener noreferrer">
            Ver organizadores, adaptador e itens de mala na Amazon{" "}
            <ExternalLink className="ml-1.5 size-3.5" />
          </a>
        </Button>
      </div>
    </div>
  );
}

// Gera um link de busca do GetYourGuide já com o nome específico do
// passeio (ex.: "Beach Park, Aquiraz"), reaproveitando o mesmo dado que já
// alimenta o marcador do mapa ({{LOCAL: ...}}). Isso evita ter que confiar
// na IA pra gerar um link por atividade (risco de link inventado/quebrado):
// o link é montado aqui no código, com um parâmetro de busca por texto que
// já foi validado manualmente no GetYourGuide.
// Remove marcadores {{LOCAL: ...}} que sobraram no texto (ex.: quando nenhuma
// foto foi resolvida pro lugar). Só afeta a exibição: a extração de fotos e
// do mapa continua usando o conteúdo bruto.
function stripLocalMarkers(text: string): string {
  return text.replace(/\s*\{\{\s*LOCAL\s*:[^}]*\}\}/gi, "").replace(/[ \t]+$/gm, "");
}

// Só faz sentido oferecer "Reservar" (busca no GetYourGuide) pra passeios e
// atrações. Hospedagem, restaurantes, praias, aeroportos etc. não são
// reserváveis por lá.
const NON_BOOKABLE_PLACE =
  /^(pousada|hotel|resort|hostel|flat|apart|casa|villa|vila|restaurante|bar|caf[eé]|bistr[oô]|aeroporto|rodovi[aá]ria|estac|praia|centro|bairro|pra[cç]a|largo|miradouro|rua|avenida|rio|baixa|alfama)\b/i;

// Palavras que, em qualquer posição do nome, indicam hospedagem, compras ou
// área comercial (ex.: "Universal's Endless Summer Resort", "Disney Springs",
// "Orlando Vineland Premium Outlets", "The Florida Mall").
const NON_BOOKABLE_ANYWHERE =
  /\b(resort|inn|suites?|hotel|pousada|hostel|lodge|outlets?|mall|shopping|citywalk|springs|downtown|boardwalk|livraria|factory|conserveira|loja|lojas|mercado|feira|bazar|boutique|padaria|confeitaria|pastelaria|cervejaria|tasca|taberna|adega|cantina|pizzaria|churrascaria|sorveteria|cafeteria|restaurante)\b/i;

function isBookableActivity(place: string, lodgingText: string): boolean {
  const label = (place.split(",")[0] ?? place).trim();
  if (!label || NON_BOOKABLE_PLACE.test(label) || NON_BOOKABLE_ANYWHERE.test(label)) return false;
  // Nome que aparece na seção de hospedagem sugerida = hotel/pousada.
  if (lodgingText.toLowerCase().includes(label.toLowerCase())) return false;
  return true;
}

function LinkCards({ body, empty }: { body: string; empty: string }) {
  const links = extractLinks(body);
  if (links.length === 0) {
    return body ? (
      <Markdown content={body} />
    ) : (
      <p className="text-sm text-muted-foreground">{empty}</p>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {links.map((link) => (
        <div key={link.url} className="card-luna flex items-center justify-between gap-3 p-4">
          <span className="text-sm font-medium">{link.label}</span>
          <Button asChild size="sm" variant="secondary">
            <a href={link.url} target="_blank" rel="noreferrer">
              Ver opções <ExternalLink className="ml-1 size-3.5" />
            </a>
          </Button>
        </div>
      ))}
    </div>
  );
}

// Seção "Roteiro dia a dia" com edição direta opcional (remover/reordenar
// atividades sem passar pela IA). `onEditDays` só vem preenchido na aba
// "Viagem" autenticada (ver src/routes/minhas-viagens/$tripId.tsx) — no
// link público de compartilhamento (roteiro/$token.tsx) a prop não é
// passada, então os controles de edição nem aparecem.
//
// Estado local otimista: a mudança aparece na hora, e só é revertida se o
// salvamento no servidor falhar. Ressincronizamos com `itinerary.dias`
// sempre que o texto bruto do roteiro muda de verdade (ex.: a Luna gerou
// uma nova versão pelo chat) — o `itinerary.raw` como dependência garante
// isso sem apagar uma edição em andamento por engano.
function DayByDaySection({
  itinerary,
  onEditDays,
}: {
  itinerary: Itinerary;
  onEditDays?: ((rawContent: string) => Promise<void>) | undefined;
}) {
  const [editMode, setEditMode] = useState(false);
  const [days, setDays] = useState<ItineraryDay[]>(itinerary.dias);
  const lodgingText = stripLocalMarkers(itinerary.hospedagem);

  useEffect(() => {
    setDays(itinerary.dias);
  }, [itinerary.raw, itinerary.dias]);

  async function persist(nextDays: ItineraryDay[]) {
    const previous = days;
    setDays(nextDays);
    if (!onEditDays) return;
    try {
      await onEditDays(updateDaysInRawContent(itinerary.raw, nextDays));
    } catch {
      setDays(previous);
      toast.error("Não consegui salvar essa alteração. Tente de novo.");
    }
  }

  function removeActivity(dayIndex: number, activityIndex: number) {
    void persist(
      days.map((day, di) =>
        di === dayIndex
          ? { ...day, activities: day.activities.filter((_, ai) => ai !== activityIndex) }
          : day,
      ),
    );
  }

  function moveActivity(dayIndex: number, activityIndex: number, direction: -1 | 1) {
    const day = days[dayIndex];
    if (!day) return;
    const target = activityIndex + direction;
    if (target < 0 || target >= day.activities.length) return;
    const activities = [...day.activities];
    const [moved] = activities.splice(activityIndex, 1);
    activities.splice(target, 0, moved!);
    void persist(days.map((d, di) => (di === dayIndex ? { ...d, activities } : d)));
  }

  if (days.length === 0) return null;

  return (
    <section className="card-luna p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-medium">Roteiro dia a dia</h3>
        {onEditDays && (
          <Button
            variant={editMode ? "default" : "secondary"}
            size="sm"
            onClick={() => setEditMode((v) => !v)}
          >
            <Pencil className="mr-1.5 size-3.5" />
            {editMode ? "Concluir edição" : "Editar roteiro"}
          </Button>
        )}
      </div>
      {editMode && (
        <p className="mt-2 text-xs text-muted-foreground">
          Reordene ou remova atividades: a mudança já é salva na hora, sem precisar pedir pra Luna.
        </p>
      )}
      <ol className="mt-5 space-y-6 border-l border-border pl-6">
        {days.map((day, dayIndex) => (
          <li key={day.title} className="relative">
            <span className="absolute -left-[31px] top-1 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Sparkles className="size-3" />
            </span>
            <h4 className="font-display text-lg font-medium">{day.title}</h4>
            <ul className="mt-3 space-y-2">
              {day.activities.map((activity, index) => {
                const Icon = ICONS[activity.kind];
                const place: string | undefined = activity.places[0];
                const placeLabel = place ? (place.split(",")[0] ?? place).trim() : "";
                return (
                  <li
                    key={activity.text + index}
                    className="flex items-start gap-3 rounded-xl bg-muted/60 p-3"
                  >
                    <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div className="flex-1">
                      <span className="text-sm">{activity.text}</span>
                      {activity.kind === "passeio" &&
                        place &&
                        !editMode &&
                        isBookableActivity(place, lodgingText) && (
                          <a
                            href={activityBookingUrl(place)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <ExternalLink className="size-3" />
                            Reservar {placeLabel}
                          </a>
                        )}
                    </div>
                    {editMode && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label="Mover atividade pra cima"
                          disabled={index === 0}
                          onClick={() => moveActivity(dayIndex, index, -1)}
                          className="rounded-md p-1 text-muted-foreground transition hover:bg-background disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Mover atividade pra baixo"
                          disabled={index === day.activities.length - 1}
                          onClick={() => moveActivity(dayIndex, index, 1)}
                          className="rounded-md p-1 text-muted-foreground transition hover:bg-background disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Remover atividade"
                          onClick={() => removeActivity(dayIndex, index)}
                          className="rounded-md p-1 text-destructive transition hover:bg-destructive/10"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ItineraryView({
  itinerary,
  destination,
  rawDates,
  storageKey,
  onEditDays,
}: {
  itinerary: Itinerary;
  destination?: string;
  rawDates?: unknown;
  storageKey?: string;
  onEditDays?: ((rawContent: string) => Promise<void>) | undefined;
}) {
  const hotelPlaces = useMemo(
    () => extractSectionPlaceNames(itinerary.hospedagem, destination),
    [itinerary.hospedagem, destination],
  );
  const restaurantPlaces = useMemo(
    () => extractSectionPlaceNames(itinerary.restaurantes, destination),
    [itinerary.restaurantes, destination],
  );

  const dayMapEntries = useMemo(() => {
    const primaryHotel = hotelPlaces[0];
    const totalDays = itinerary.dias.length;
    const canUseDestinationAsCity = Boolean(destination) && !isMacroRegionDestination(destination);

    return itinerary.dias.map((day, index) => {
      const match = /^Dia\s*\d+/i.exec(day.title);

      // Descobre a cidade principal deste dia a partir de lugares que já vêm com ", Cidade"
      // (ex.: "Projeto TAMAR, Praia do Forte" -> "Praia do Forte"), evitando anexar regiões
      // genéricas como "Nordeste Brasileiro" ou "Europa".
      let dayCity = canUseDestinationAsCity ? (destination ?? "") : "";
      for (const act of day.activities) {
        if (act.kind === "voo") continue;
        for (const p of act.places) {
          const commaIdx = p.indexOf(",");
          if (commaIdx > 0) {
            const candidateCity = p.slice(commaIdx + 1).trim();
            if (candidateCity && !isMacroRegionDestination(candidateCity)) {
              dayCity = candidateCity;
              break;
            }
          }
        }
        if (dayCity && !canUseDestinationAsCity) break;
      }

      const rawPlaces = day.activities
        .flatMap((act) => {
          if (act.kind === "voo" && act.places.length >= 2) {
            // Em dias de chegada (Dia 1), mantém só o aeroporto de desembarque no destino;
            // em dias de retorno (último dia), mantém só o aeroporto local de embarque,
            // evitando traçar rota terrestre de 2.000 km até a cidade de origem.
            if (index === 0) return [act.places[act.places.length - 1]!];
            if (totalDays > 1 && index === totalDays - 1) return [act.places[0]!];
          }
          return act.places;
        })
        .map((p) => {
          const trimmed = p.trim();
          if (!trimmed) return "";
          if (trimmed.includes(",") || !dayCity) return trimmed;
          if (trimmed.toLowerCase().includes(dayCity.toLowerCase())) return trimmed;
          return `${trimmed}, ${dayCity}`;
        })
        .filter(Boolean);

      const uniqueDayPlaces = Array.from(new Set(rawPlaces));
      // Se o dia tem só 1 passeio e o hotel é na mesma região, conecta a rota saindo do hotel
      const placeNames =
        uniqueDayPlaces.length === 1 && primaryHotel && primaryHotel !== uniqueDayPlaces[0]
          ? [primaryHotel, uniqueDayPlaces[0]!]
          : uniqueDayPlaces;
      return {
        label: match ? match[0] : `Dia ${index + 1}`,
        placeNames,
      };
    });
  }, [itinerary.dias, destination, hotelPlaces]);

  const overviewNames = useMemo(() => {
    // Monta a Visão geral em ordem cronológica real da viagem (1 marco principal por dia),
    // evitando cabeçalhos de data e mantendo a sequência geográfica do Dia 1 ao último dia.
    const chronologicalStops: string[] = [];
    for (const dayEntry of dayMapEntries) {
      const preferred =
        dayEntry.placeNames.find((p) => !/\baeroporto\b/i.test(p)) ?? dayEntry.placeNames[0];
      if (preferred && !chronologicalStops.includes(preferred)) {
        chronologicalStops.push(preferred);
      }
    }
    if (chronologicalStops.length < 2) {
      for (const extra of [...hotelPlaces.slice(0, 3), ...restaurantPlaces.slice(0, 3)]) {
        if (extra && !chronologicalStops.includes(extra)) chronologicalStops.push(extra);
      }
    }
    return chronologicalStops.slice(0, 10);
  }, [hotelPlaces, dayMapEntries, restaurantPlaces]);
  const hotelActions = useMemo(
    () =>
      extractSuggestedHotelActions(itinerary.hospedagem, itinerary.linksHospedagem, destination),
    [itinerary.hospedagem, itinerary.linksHospedagem, destination],
  );
  const budgetSummary = useMemo(() => estimateItineraryBudget(itinerary), [itinerary]);
  return (
    <div className="space-y-6">
      <header className="luna-itinerary-reveal rounded-2xl border border-[#C9A84C]/30 bg-gradient-to-br from-primary/12 via-secondary/45 to-accent/35 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-primary">Luna</p>
            <h2 className="mt-1 font-display text-3xl font-medium">Seu roteiro completo</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tudo organizado: documentos, dia a dia, restaurantes, reservas e checklist.
            </p>
          </div>
          {destination && (
            <div className="flex flex-wrap items-center gap-2">
              <DownloadCalendarButton
                itinerary={itinerary}
                destination={destination}
                rawDates={rawDates}
              />
              <DownloadPdfButton itinerary={itinerary} destination={destination} />
            </div>
          )}
        </div>
      </header>

      {destination && (
        <TripMap destination={destination} overviewNames={overviewNames} days={dayMapEntries} />
      )}

      {budgetSummary && (
        <section className="card-luna border-[#C9A84C]/35 bg-[#F9F5EF]/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-xl font-normal">
              <Wallet className="size-4 text-[#C9A84C]" /> Panorama de valores citados no roteiro
            </h3>
            <span className="text-xs text-muted-foreground">
              Estimativas sujeitas à disponibilidade na reserva
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {budgetSummary.categories.map((cat) => (
              <div
                key={cat.label}
                className="rounded-xl border border-[#C9A84C]/25 bg-background/80 p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm text-foreground">{cat.label}</p>
                  <p className="shrink-0 text-sm text-primary">
                    {cat.min === cat.max
                      ? formatBrl(cat.min)
                      : `${formatBrl(cat.min)} a ${formatBrl(cat.max)}`}
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{cat.note}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Accordion type="multiple" defaultValue={["docs"]} className="card-luna px-5">
        <AccordionItem value="docs" className="border-none">
          <AccordionTrigger className="font-display text-lg">
            <span className="flex items-center gap-2">
              <FileText className="size-4 text-primary" /> Documentação e requisitos
            </span>
          </AccordionTrigger>
          <AccordionContent>
            {itinerary.documentacao ? (
              <Markdown content={itinerary.documentacao} />
            ) : (
              <p className="text-sm text-muted-foreground">Sem informações de documentação.</p>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {itinerary.hospedagem && (
        <section className="card-luna p-6">
          <h3 className="flex items-center gap-2 font-display text-xl font-medium">
            <BedDouble className="size-4 text-primary" /> Hospedagem sugerida
          </h3>
          <div className="mt-4">
            <Markdown content={stripLocalMarkers(itinerary.hospedagem)} />
          </div>
          {hotelActions.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2.5 border-t border-border/60 pt-4">
              {hotelActions.map((hotel) => (
                <Button
                  key={hotel.url}
                  asChild
                  size="sm"
                  variant="secondary"
                  className="rounded-xl"
                >
                  <a href={hotel.url} target="_blank" rel="noopener noreferrer">
                    Ver tarifas: {hotel.label} <ExternalLink className="ml-1.5 size-3.5" />
                  </a>
                </Button>
              ))}
            </div>
          )}
        </section>
      )}

      <DayByDaySection itinerary={itinerary} onEditDays={onEditDays} />

      {itinerary.restaurantes && (
        <section className="card-luna p-6">
          <h3 className="flex items-center gap-2 font-display text-xl font-medium">
            <UtensilsCrossed className="size-4 text-primary" /> Restaurantes
          </h3>
          <div className="mt-4">
            <Markdown content={stripLocalMarkers(itinerary.restaurantes)} />
          </div>
        </section>
      )}

      {itinerary.recomendacoes && (
        <section className="card-luna p-6">
          <h3 className="flex items-center gap-2 font-display text-xl font-medium">
            <Luggage className="size-4 text-primary" /> Recomendações
          </h3>
          <div className="mt-4">
            <Markdown content={itinerary.recomendacoes} />
          </div>
        </section>
      )}

      <section className="card-luna p-6">
        <Tabs defaultValue="transporte">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-muted/60">
            <TabsTrigger value="transporte">Transporte</TabsTrigger>
            <TabsTrigger value="hospedagem">Hospedagem</TabsTrigger>
            <TabsTrigger value="passeios">Passeios</TabsTrigger>
            <TabsTrigger value="seguro">Seguro</TabsTrigger>
            <TabsTrigger value="chip-transfer">Chip, Câmbio e Transfer</TabsTrigger>
            <TabsTrigger value="documentos">Documentos</TabsTrigger>
            <TabsTrigger value="checklist">Checklist</TabsTrigger>
            <TabsTrigger value="essencial">Essencial</TabsTrigger>
          </TabsList>
          <TabsContent value="transporte" className="pt-5">
            <LinkCards body={itinerary.linksTransporte} empty="Sem links de transporte." />
          </TabsContent>
          <TabsContent value="hospedagem" className="pt-5">
            <LinkCards body={itinerary.linksHospedagem} empty="Sem links de hospedagem." />
          </TabsContent>
          <TabsContent value="passeios" className="pt-5">
            <LinkCards body={itinerary.linksPasseios} empty="Sem links de passeios." />
          </TabsContent>
          <TabsContent value="seguro" className="pt-5">
            <LinkCards body={itinerary.linksSeguro} empty="Sem links de seguro viagem." />
          </TabsContent>
          <TabsContent value="chip-transfer" className="pt-5 space-y-5">
            <LinkCards body={itinerary.linksChip} empty="Sem links de chip/internet." />
            {itinerary.linksCambio && (
              <LinkCards body={itinerary.linksCambio} empty="Sem links de câmbio." />
            )}
            <LinkCards body={itinerary.linksTransfer} empty="Sem links de transfer." />
          </TabsContent>
          <TabsContent value="documentos" className="pt-5">
            {itinerary.documentacao ? (
              <Markdown content={itinerary.documentacao} />
            ) : (
              <p className="text-sm text-muted-foreground">Sem documentos listados.</p>
            )}
          </TabsContent>
          <TabsContent value="checklist" className="pt-5">
            <ChecklistBlock
              items={itinerary.checklist}
              storageKey={storageKey ?? destination ?? "padrao"}
            />
          </TabsContent>
          <TabsContent value="essencial" className="pt-5">
            {itinerary.essencial ? (
              <Markdown content={itinerary.essencial} />
            ) : (
              <p className="text-sm text-muted-foreground">Sem informações essenciais.</p>
            )}
          </TabsContent>
        </Tabs>
        <p className="mt-5 border-t border-border/50 pt-3 text-xs text-muted-foreground">
          Links diretos para parceiros oficiais: você reserva pelo mesmo preço do site e apoia a
          Luna sem nenhum custo adicional.
        </p>
      </section>

      {itinerary.dicas && (
        <section className="rounded-2xl border border-accent/60 bg-accent/25 p-6">
          <h3 className="flex items-center gap-2 font-display text-xl font-medium">
            <Lightbulb className="size-4 text-accent-foreground" /> Dicas finais da Luna
          </h3>
          <div className="mt-3">
            <Markdown content={itinerary.dicas} />
          </div>
        </section>
      )}
    </div>
  );
}
