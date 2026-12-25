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
  Plus,
  Copy,
  Sun,
  Coins,
  PlugZap,
  Clock,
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
import { Input } from "@/components/ui/input";
import { TripMap } from "@/components/TripMap";
import { TicketPerforation } from "@/components/TicketPerforation";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { downloadItineraryPdf } from "@/lib/itinerary-pdf";
import { downloadItineraryIcs } from "@/lib/itinerary-ics";
import { estimateItineraryBudget, formatBrl } from "@/lib/itinerary-budget";
import { buildDestinationBrief } from "@/lib/destination-brief";
import { trackAffiliateClick } from "@/lib/funnel";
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
  getAffiliatePartnerMeta,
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

function ChecklistBlock({
  items,
  storageKey,
  destination,
}: {
  items: string[];
  storageKey: string;
  destination?: string | undefined;
}) {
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
          <a
            href={packingEssentialsAmazonUrl()}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackAffiliateClick({
                url: packingEssentialsAmazonUrl(),
                placement: "checklist_amazon",
                destination,
                tripId: storageKey,
              })
            }
          >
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

function LinkCards({
  body,
  empty,
  placement,
  destination,
  tripId,
}: {
  body: string;
  empty: string;
  placement: string;
  destination?: string | undefined;
  tripId?: string | undefined;
}) {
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
      {links.map((link) => {
        const meta = getAffiliatePartnerMeta(link.url);
        return (
          <div key={link.url} className="card-luna flex flex-col justify-between gap-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-normal text-foreground">{link.label}</span>
              <Button asChild size="sm" variant="secondary" className="shrink-0">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    trackAffiliateClick({
                      url: link.url,
                      placement,
                      destination,
                      tripId,
                    })
                  }
                >
                  Ver opções <ExternalLink className="ml-1 size-3.5" />
                </a>
              </Button>
            </div>
            {meta.coupon && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(meta.coupon!)
                    .then(() =>
                      toast.success(
                        `Cupom ${meta.coupon} copiado! Cole no checkout para ${meta.discountLabel ?? "desconto"}.`,
                      ),
                    );
                }}
                className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#C9A84C]/45 bg-[#F9F5EF] px-2.5 py-1 text-xs text-[#1A2240] transition hover:bg-[#E6E6FA]"
              >
                <Copy className="size-3 text-[#C9A84C]" />
                <span>
                  {meta.discountLabel ? `${meta.discountLabel} · ` : ""}Cupom {meta.coupon} (copiar)
                </span>
              </button>
            )}
          </div>
        );
      })}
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
const MANUAL_KIND_OPTIONS: Array<{ id: ItineraryActivity["kind"]; label: string }> = [
  { id: "passeio", label: "Passeio" },
  { id: "refeicao", label: "Refeição" },
  { id: "transporte", label: "Transporte" },
  { id: "voo", label: "Voo" },
  { id: "outro", label: "Nota / Reserva" },
];

function DayByDaySection({
  itinerary,
  days,
  onDaysChange,
  onEditDays,
  destination,
  tripId,
}: {
  itinerary: Itinerary;
  days: ItineraryDay[];
  onDaysChange: (next: ItineraryDay[]) => void;
  onEditDays?: ((rawContent: string) => Promise<void>) | undefined;
  destination?: string | undefined;
  tripId?: string | undefined;
}) {
  const [editMode, setEditMode] = useState(false);
  const [addingDayIndex, setAddingDayIndex] = useState<number | null>(null);
  const [newKind, setNewKind] = useState<ItineraryActivity["kind"]>("passeio");
  const [newText, setNewText] = useState("");
  const [newPlace, setNewPlace] = useState("");
  const lodgingText = stripLocalMarkers(itinerary.hospedagem);

  async function persist(nextDays: ItineraryDay[]) {
    const previous = days;
    onDaysChange(nextDays);
    if (!onEditDays) return;
    try {
      await onEditDays(updateDaysInRawContent(itinerary.raw, nextDays));
    } catch {
      onDaysChange(previous);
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

  function openAddForm(dayIndex: number) {
    setAddingDayIndex(dayIndex);
    setNewKind("passeio");
    setNewText("");
    setNewPlace("");
  }

  function submitAddActivity(dayIndex: number) {
    const cleanText = newText.replace(/[—–]/g, "·").trim();
    const cleanPlace = newPlace.replace(/[—–]/g, "·").replace(/[{}]/g, "").trim();
    if (!cleanText) {
      toast.error("Escreva uma descrição ou nota para adicionar ao dia.");
      return;
    }
    const created: ItineraryActivity = {
      kind: newKind,
      text: cleanText,
      places: cleanPlace ? [cleanPlace] : [],
    };
    const nextDays = days.map((d, di) =>
      di === dayIndex ? { ...d, activities: [...d.activities, created] } : d,
    );
    setAddingDayIndex(null);
    setNewText("");
    setNewPlace("");
    void persist(nextDays);
    toast.success("Item adicionado ao roteiro!");
  }

  if (days.length === 0) return null;

  return (
    <section className="card-luna p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-normal">Roteiro dia a dia</h3>
        {onEditDays && (
          <Button
            variant={editMode ? "default" : "secondary"}
            size="sm"
            onClick={() => {
              setEditMode((v) => !v);
              setAddingDayIndex(null);
            }}
          >
            <Pencil className="mr-1.5 size-3.5" />
            {editMode ? "Concluir edição" : "Editar roteiro"}
          </Button>
        )}
      </div>
      {editMode && (
        <p className="mt-2 text-xs text-muted-foreground">
          Adicione paradas ou notas de reserva, reordene ou remova itens: o mapa e o roteiro são
          atualizados na hora.
        </p>
      )}
      <ol className="mt-5 space-y-6 border-l border-border pl-6">
        {days.map((day, dayIndex) => (
          <li key={day.title} className="relative">
            <span className="absolute -left-[31px] top-1 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Sparkles className="size-3" />
            </span>
            <h4 className="font-display text-lg font-normal">{day.title}</h4>
            <ul className="mt-3 space-y-2">
              {day.activities.map((activity, index) => {
                const Icon = ICONS[activity.kind];
                const place: string | undefined = activity.places[0];
                const placeLabel = place ? (place.split(",")[0] ?? place).trim() : "";
                const bookingHref = place ? activityBookingUrl(place) : "";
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
                            href={bookingHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackAffiliateClick({
                                url: bookingHref,
                                placement: "dia_a_dia_passeio",
                                destination,
                                tripId,
                              })
                            }
                            className="mt-1 flex items-center gap-1 text-xs font-normal text-primary hover:underline"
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

            {editMode &&
              (addingDayIndex === dayIndex ? (
                <div className="mt-3 space-y-3 rounded-2xl border border-[#C9A84C]/40 bg-[#F9F5EF]/75 p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {MANUAL_KIND_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewKind(opt.id)}
                        className={`rounded-full border px-2.5 py-1 text-xs transition ${
                          newKind === opt.id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Descrição ou nota (ex.: Jantar às 20h · Reserva confirmada #4821)"
                    className="bg-background"
                    maxLength={280}
                  />
                  <Input
                    value={newPlace}
                    onChange={(e) => setNewPlace(e.target.value)}
                    placeholder="Local para entrar na rota do mapa (opcional, ex.: Time Out Market, Lisboa)"
                    className="bg-background"
                    maxLength={120}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        submitAddActivity(dayIndex);
                      }
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-xl"
                      onClick={() => submitAddActivity(dayIndex)}
                    >
                      Salvar neste dia
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="rounded-xl"
                      onClick={() => setAddingDayIndex(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openAddForm(dayIndex)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary/40 px-3 py-1.5 text-xs text-primary transition hover:border-primary hover:bg-primary/5"
                >
                  <Plus className="size-3.5" /> Adicionar parada ou nota neste dia
                </button>
              ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ItineraryView({
  itinerary,
  destination,
  origin,
  rawDates,
  storageKey,
  onEditDays,
}: {
  itinerary: Itinerary;
  destination?: string;
  origin?: string | null | undefined;
  rawDates?: unknown;
  storageKey?: string;
  onEditDays?: ((rawContent: string) => Promise<void>) | undefined;
}) {
  const [liveDays, setLiveDays] = useState<ItineraryDay[]>(itinerary.dias);

  useEffect(() => {
    setLiveDays(itinerary.dias);
  }, [itinerary.raw, itinerary.dias]);

  const effectiveItinerary = useMemo<Itinerary>(
    () => ({ ...itinerary, dias: liveDays }),
    [itinerary, liveDays],
  );

  const hotelPlaces = useMemo(
    () => extractSectionPlaceNames(effectiveItinerary.hospedagem, destination),
    [effectiveItinerary.hospedagem, destination],
  );
  const restaurantPlaces = useMemo(
    () => extractSectionPlaceNames(effectiveItinerary.restaurantes, destination),
    [effectiveItinerary.restaurantes, destination],
  );

  const dayMapEntries = useMemo(() => {
    const primaryHotel = hotelPlaces[0];
    const totalDays = effectiveItinerary.dias.length;
    const canUseDestinationAsCity = Boolean(destination) && !isMacroRegionDestination(destination);

    return effectiveItinerary.dias.map((day, index) => {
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
  }, [effectiveItinerary.dias, destination, hotelPlaces]);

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
      extractSuggestedHotelActions(
        effectiveItinerary.hospedagem,
        effectiveItinerary.linksHospedagem,
        destination,
      ),
    [effectiveItinerary.hospedagem, effectiveItinerary.linksHospedagem, destination],
  );
  const budgetSummary = useMemo(
    () => estimateItineraryBudget(effectiveItinerary),
    [effectiveItinerary],
  );
  const destinationBrief = useMemo(
    () => buildDestinationBrief(destination, effectiveItinerary, rawDates),
    [destination, effectiveItinerary, rawDates],
  );

  return (
    <div className="space-y-6">
      <header className="luna-itinerary-reveal card-luna relative border-[#C9A84C]/35 bg-[#F9F5EF] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <p>Seu roteiro está pronto</p>
          {liveDays.length > 0 && (
            <p>
              {liveDays.length} {liveDays.length === 1 ? "dia" : "dias"}
            </p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-5">
          {origin && (
            <>
              <p className="font-display text-3xl font-normal text-foreground sm:text-5xl">
                {origin}
              </p>
              <span
                aria-hidden="true"
                className="flex items-center gap-3 text-[#C9A84C] sm:min-w-16 sm:flex-1"
              >
                <span className="hidden flex-1 border-t border-dashed border-[#C9A84C]/70 sm:block" />
                <Plane className="size-5 rotate-45" strokeWidth={1.4} />
                <span className="hidden flex-1 border-t border-dashed border-[#C9A84C]/70 sm:block" />
              </span>
            </>
          )}
          <h2 className="font-display text-3xl font-normal italic text-primary sm:text-5xl">
            {destination ?? "Seu roteiro completo"}
          </h2>
        </div>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-primary">
              <Sun className="size-3.5 text-[#C9A84C]" /> Clima na época
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-foreground">
              {destinationBrief.climate}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-primary">
              <Coins className="size-3.5 text-[#C9A84C]" /> Moeda e pagamento
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-foreground">
              {destinationBrief.currency}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-primary">
              <PlugZap className="size-3.5 text-[#C9A84C]" /> Tomada e voltagem
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-foreground">
              {destinationBrief.power}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-primary">
              <Clock className="size-3.5 text-[#C9A84C]" /> Fuso horário
            </dt>
            <dd className="mt-1 text-sm leading-relaxed text-foreground">
              {destinationBrief.timezone}
            </dd>
          </div>
        </dl>

        {destination && (
          <>
            <TicketPerforation className="-mx-6 mt-7 sm:-mx-8" />
            <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <p className="font-display text-xl text-foreground">Leve com você</p>
              <div className="flex flex-wrap items-center gap-2">
                <PwaInstallButton />
                <DownloadCalendarButton
                  itinerary={effectiveItinerary}
                  destination={destination}
                  rawDates={rawDates}
                />
                <DownloadPdfButton itinerary={effectiveItinerary} destination={destination} />
              </div>
            </div>
          </>
        )}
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
                  <a
                    href={hotel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackAffiliateClick({
                        url: hotel.url,
                        placement: "secao_hospedagem_sugerida",
                        destination,
                        tripId: storageKey,
                      })
                    }
                  >
                    Ver tarifas: {hotel.label} <ExternalLink className="ml-1.5 size-3.5" />
                  </a>
                </Button>
              ))}
            </div>
          )}
        </section>
      )}

      <DayByDaySection
        itinerary={itinerary}
        days={liveDays}
        onDaysChange={setLiveDays}
        onEditDays={onEditDays}
        destination={destination}
        tripId={storageKey}
      />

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
            <LinkCards
              body={itinerary.linksTransporte}
              empty="Sem links de transporte."
              placement="aba_transporte"
              destination={destination}
              tripId={storageKey}
            />
          </TabsContent>
          <TabsContent value="hospedagem" className="pt-5">
            <LinkCards
              body={itinerary.linksHospedagem}
              empty="Sem links de hospedagem."
              placement="aba_hospedagem"
              destination={destination}
              tripId={storageKey}
            />
          </TabsContent>
          <TabsContent value="passeios" className="pt-5">
            <LinkCards
              body={itinerary.linksPasseios}
              empty="Sem links de passeios."
              placement="aba_passeios"
              destination={destination}
              tripId={storageKey}
            />
          </TabsContent>
          <TabsContent value="seguro" className="pt-5">
            <LinkCards
              body={itinerary.linksSeguro}
              empty="Sem links de seguro viagem."
              placement="aba_seguro"
              destination={destination}
              tripId={storageKey}
            />
          </TabsContent>
          <TabsContent value="chip-transfer" className="pt-5 space-y-5">
            <LinkCards
              body={itinerary.linksChip}
              empty="Sem links de chip/internet."
              placement="aba_chip_esim"
              destination={destination}
              tripId={storageKey}
            />
            {itinerary.linksCambio && (
              <LinkCards
                body={itinerary.linksCambio}
                empty="Sem links de câmbio."
                placement="aba_cambio"
                destination={destination}
                tripId={storageKey}
              />
            )}
            <LinkCards
              body={itinerary.linksTransfer}
              empty="Sem links de transfer."
              placement="aba_transfer_bagagem"
              destination={destination}
              tripId={storageKey}
            />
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
              destination={destination}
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
          A Luna pode receber comissão se você reservar por estes links e pelos botões do roteiro,
          sem custo extra para você.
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
