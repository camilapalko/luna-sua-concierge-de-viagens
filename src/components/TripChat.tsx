import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Send, Sparkles, AlertCircle, RotateCcw, CheckCircle2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/Markdown";
import { ItineraryView } from "@/components/ItineraryView";
import { LunaLogo } from "@/components/LunaLogo";
import { LunaAvatar } from "@/components/LunaAvatar";
import { useLunaSkin, type SkinId } from "@/lib/luna-skins";
import { SwipeFlow } from "@/components/SwipeFlow";
import { isItineraryMessage, looksLikeItineraryAttempt, parseItinerary } from "@/lib/itinerary";
import { supabase } from "@/integrations/supabase/client";
import { upgradeTripToComplete } from "@/lib/trip-upsell.functions";
import { updateTripStatus, type MessageRow, type TripRow } from "@/lib/trips.functions";
import { cn } from "@/lib/utils";
import { trackStep } from "@/lib/funnel";
import { citiesFromDestination } from "@/lib/destination-scope";
import { displayUserMessage } from "@/lib/user-message-display";

type ChatMessage = Pick<MessageRow, "role" | "content"> & {
  id?: string;
  error?: boolean;
  retryOf?: string;
};

// Depois de quanto tempo "pensando" mostramos um aviso extra de paciência.
// Respostas normais chegam bem antes disso; isso só aparece quando a Luna
// está numa rodada de continuação automática (resposta grande, cortada pelo
// limite de tokens do modelo) ou a API está mais lenta que o normal.
const SLOW_RESPONSE_HINT_MS = 2800;
// Etapas vivas exibidas enquanto a Luna pesquisa e estrutura a resposta.
// Só aparecem quando a Luna está mesmo montando o roteiro.
const ITINERARY_WAIT = [
  "Lendo suas preferências e contexto da viagem…",
  "Pesquisando valores e referências atuais do destino…",
  "Selecionando hospedagens, passeios e restaurantes no seu estilo…",
  "Organizando a logística dos dias por proximidade e mapa…",
  "Finalizando checklist e links de reserva…",
];
const REPLY_WAIT = [
  "Lendo o que você me contou…",
  "Pensando na melhor sugestão para você…",
  "Quase lá…",
];
// Mesmos sinais que o servidor usa para saber que é hora do roteiro completo.
const WANTS_ITINERARY =
  /roteiro|montar|monte|escolhi estas atra|pode seguir|fechado|confirm|finaliz|surpreend/i;

// Cidades da viagem para o deslizar: a rota escolhida no questionario, ou os
// lugares que a pessoa digitou. Sem nenhuma dessas, devolve null (destino
// amplo demais: a Luna ainda precisa definir a rota na conversa).
function tripCities(profile: TripRow["profile"] | null | undefined): string[] | null {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const route = str(profile?.["route_choice"]);
  const specifics = str(profile?.["destination_specifics"]);
  const ignored = ["Pode montar a rota pra mim", "Já sei quais lugares quero visitar"];
  const raw = route || (ignored.includes(specifics) ? "" : specifics);
  const list = raw
    .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 3);
  if (list.length > 0) return list;
  const fromDestination = citiesFromDestination(profile?.["destination"]).slice(0, 3);
  return fromDestination.length > 0 ? fromDestination : null;
}

// A Luna termina perguntas com alternativas numa linha [[OPÇÕES: a | b | c]].
// O app esconde essa linha (inclusive enquanto ainda está chegando) e mostra as
// alternativas como botões de resposta rápida.
function splitOptions(content: string): { text: string; options: string[] } {
  const full = /\[\[\s*OP(?:Ç|C)(?:Õ|O)ES\s*:\s*([^\]]*)\]\]\s*$/i.exec(content);
  if (full) {
    const options = (full[1] ?? "")
      .split("|")
      .map((o) => o.trim())
      .filter((o) => o.length > 0 && o.length <= 60)
      .slice(0, 5);
    return { text: content.slice(0, full.index).trimEnd(), options };
  }
  const partial = /\[\[[^\]]*$/.exec(content);
  if (partial) return { text: content.slice(0, partial.index).trimEnd(), options: [] };
  return { text: content, options: [] };
}

const REFINEMENT_SUGGESTIONS = [
  "Deixe o ritmo dos dias um pouco mais leve",
  "Sugira mais opções gastronômicas locais",
  "Mostre alternativas mais econômicas de passeios",
];

export function TripChat({
  trip,
  initialMessages,
  onMessagesChange,
  onOpenItinerary,
}: {
  trip: TripRow;
  initialMessages: MessageRow[];
  onMessagesChange?: (messages: ChatMessage[]) => void;
  onOpenItinerary?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSlowHint, setShowSlowHint] = useState(false);
  const [waitStep, setWaitStep] = useState(0);
  const [waitMessages, setWaitMessages] = useState<string[]>(REPLY_WAIT);
  const [swipeOpen, setSwipeOpen] = useState(false);
  const cities = useMemo(() => tripCities(trip.profile), [trip.profile]);
  // Viagem nova so de passeios com rota definida: abre o deslizar ANTES da
  // primeira resposta da Luna (a pessoa pode pular).
  const [gate, setGate] = useState(
    () =>
      !!tripCities(trip.profile) &&
      trip.profile?.["service_type"] === "Apenas Passeios" &&
      initialMessages.length === 1 &&
      initialMessages[0]?.role === "user",
  );
  const [upsellHandled, setUpsellHandled] = useState(false);
  const upgrade = useServerFn(upgradeTripToComplete);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const started = useRef(false);
  // Se esta conversa ja tinha um roteiro completo quando abriu. Separa o
  // primeiro roteiro gerado das reemissoes depois de um ajuste.
  const hadItinerary = useRef(
    initialMessages.some((m) => m.role === "assistant" && isItineraryMessage(m.content)),
  );
  const markFinished = useServerFn(updateTripStatus);
  const queryClient = useQueryClient();
  const skin = useLunaSkin([
    trip.destination,
    trip.profile?.["interests"],
    trip.profile?.["budget"],
    trip.profile?.["accommodation_type"],
  ]);

  useEffect(() => {
    // Roteiro pronto: mostra o começo dele (o bilhete), não o fim da lista.
    const last = messages[messages.length - 1];
    if (!busy && last?.role === "assistant" && isItineraryMessage(last.content)) {
      lastMessageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  useEffect(() => {
    if (!busy) {
      setShowSlowHint(false);
      setWaitStep(0);
      return;
    }
    const timer = setTimeout(() => setShowSlowHint(true), SLOW_RESPONSE_HINT_MS);
    const ticker = setInterval(() => setWaitStep((step) => step + 1), 4200);
    return () => {
      clearTimeout(timer);
      clearInterval(ticker);
    };
  }, [busy]);

  // Índice da PRIMEIRA mensagem com o roteiro completo. É essa que merece o
  // "reveal" grande (ItineraryView cheio) — qualquer roteiro completo que
  // apareça DEPOIS dela é uma reemissão por causa de uma edição pós-
  // finalização (ver REGRA CRÍTICA #3 do prompt), e mostrar o card gigante
  // de novo a cada pequeno ajuste ("troca só o hotel do Dia 3") é barulho
  // demais. Essas reemissões viram uma confirmação compacta em vez disso —
  // a aba "Viagem" já é atualizada por trás, então nada de informação se
  // perde, só o chat fica mais limpo.
  const firstItineraryIndex = useMemo(
    () => messages.findIndex((m) => m.role === "assistant" && isItineraryMessage(m.content)),
    [messages],
  );

  const send = useCallback(
    async (message?: string, options?: { skipPush?: boolean }) => {
      setWaitMessages(message && WANTS_ITINERARY.test(message) ? ITINERARY_WAIT : REPLY_WAIT);
      setBusy(true);
      if (message && !options?.skipPush) {
        setMessages((prev) => [...prev, { role: "user", content: message }]);
      }
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Sua sessão expirou. Entre novamente.");

        const ask = () =>
          fetch("/api/chat", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ tripId: trip.id, message }),
          });
        let res = await ask();
        // A IA estourou o tempo: tenta mais uma vez sozinha, avisando na tela. O
        // servidor reconhece a repetição e não grava a mensagem duas vezes.
        if (res.status === 504) {
          toast.info("Está demorando mais que o normal. Já estou tentando de novo.", {
            duration: 10000,
          });
          res = await ask();
        }

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          content?: string;
          truncated?: boolean;
          saved?: boolean;
        };

        if (!res.ok || !payload.content) {
          throw new Error(payload.error ?? "A Luna não conseguiu responder agora.");
        }

        const full = payload.content;
        setMessages((prev) => [...prev, { role: "assistant", content: full }]);
        if (payload.saved === false) {
          toast.warning(
            "Não consegui salvar esta resposta. Copie o que precisar antes de sair da página.",
            { duration: 15000 },
          );
        }
        if (payload.truncated) {
          toast.warning(
            "Este roteiro ficou longo e pode ter vindo incompleto. Se faltar algum dia, peça para eu completar.",
            { duration: 15000 },
          );
        }
        // Recarrega a viagem do banco: sem isso, a aba "Viagem" pode continuar
        // usando os dados carregados antes dessa resposta (por exemplo, se o
        // usuário trocar de aba e voltar, o chat remonta com os dados antigos
        // e "esconde" o roteiro recém-gerado até um refresh manual).
        void queryClient.invalidateQueries({ queryKey: ["trip", trip.id] });
        if (isItineraryMessage(full)) {
          trackStep("roteiro_gerado", {
            tripId: trip.id,
            meta: { primeiro: !hadItinerary.current },
          });
          hadItinerary.current = true;
          // Chama sempre que a resposta tiver o roteiro completo — mesmo se a
          // viagem já estava "finalizada" antes (edição pós-finalização) —
          // porque também precisamos atualizar itinerary_content com a nova
          // versão, não só o status.
          markFinished({
            data: { tripId: trip.id, status: "finalizada", itineraryContent: full },
          }).catch(() => {
            // silencioso: o roteiro já foi entregue, só o status/link compartilhado ficariam desatualizados
          });
        }
      } catch (error) {
        const text = error instanceof Error ? error.message : "Erro ao falar com a Luna.";
        trackStep("erro_resposta", { tripId: trip.id, meta: { erro: text.slice(0, 200) } });
        toast.error(text);
        // Além do toast (que pode passar despercebido), deixa um aviso visível
        // dentro da própria conversa, com a opção de tentar de novo sem
        // precisar redigitar a mensagem original.
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: text,
            error: true,
            ...(message ? { retryOf: message } : {}),
          },
        ]);
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
    },
    [trip.id, markFinished, queryClient],
  );

  const hasItinerary = firstItineraryIndex >= 0;
  const lastMessage = messages[messages.length - 1];
  // A Luna tentou fechar a viagem, mas o texto não passou no formato oficial:
  // em vez de deixar a pessoa sem saída, oferece gerar de novo com um toque.
  const failedItinerary =
    !!lastMessage &&
    lastMessage.role === "assistant" &&
    !lastMessage.error &&
    !isItineraryMessage(lastMessage.content) &&
    looksLikeItineraryAttempt(lastMessage.content);
  const quickOptions =
    lastMessage && lastMessage.role === "assistant" && !lastMessage.error
      ? splitOptions(lastMessage.content).options
      : [];
  const showUpsell =
    hasItinerary && !upsellHandled && !busy && trip.profile?.["service_type"] === "Apenas Passeios";

  const handleUpsell = useCallback(
    async (kind: "hospedagem" | "voos" | "ambos") => {
      setUpsellHandled(true);
      trackStep("upsell_escolha", { tripId: trip.id, meta: { opcao: kind } });
      try {
        await upgrade({ data: { tripId: trip.id } });
      } catch (error) {
        setUpsellHandled(false);
        console.error("upgradeTripToComplete:", error);
        toast.error("Não consegui atualizar a viagem agora. Tente de novo em instantes.");
        return;
      }
      const what =
        kind === "hospedagem"
          ? "sugestões de hospedagem"
          : kind === "voos"
            ? "opções de voo"
            : "sugestões de hospedagem e opções de voo";
      const ask =
        kind === "hospedagem"
          ? "tipo de hospedagem"
          : kind === "voos"
            ? "cidade de origem e horário preferido"
            : "tipo de hospedagem, cidade de origem e horário de voo preferido";
      void send(
        `Quero também ${what} para esses passeios. Pergunte só as preferências que ainda faltam (${ask}) e depois atualize o roteiro completo incluindo essas seções e os links de reserva.`,
      );
    },
    [upgrade, trip.id, send],
  );

  const finishSwipe = useCallback(
    (liked: string[]) => {
      trackStep("swipe_concluido", { tripId: trip.id, meta: { escolhidas: liked.length } });
      setSwipeOpen(false);
      const msg = `Escolhi estas atrações deslizando e quero que o roteiro priorize todas elas: ${liked.join("; ")}. Monte AGORA o roteiro completo no formato final (cabeçalho e todas as seções), sem me fazer perguntas e sem propor a divisão dos dias para eu confirmar. Se o mês não estiver definido, assuma uma época neutra e me avise no final.`;
      if (gate) {
        started.current = true;
        setGate(false);
        if (liked.length > 0) void send(msg);
        else void send();
      } else if (liked.length > 0) {
        void send(msg);
      }
    },
    [gate, send, trip.id],
  );

  const retry = useCallback(
    (message: string) => {
      void send(message, { skipPush: true });
    },
    [send],
  );

  useEffect(() => {
    if (started.current) return;
    if (gate) return;
    const last = initialMessages[initialMessages.length - 1];
    if (last && last.role === "user") {
      started.current = true;
      void send();
    }
  }, [initialMessages, send, gate]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="thin-scrollbar flex-1 space-y-5 overflow-y-auto px-4 pt-5 pb-6 sm:px-6">
        {messages.map((message, index) => (
          <div
            key={message.id ?? index}
            ref={index === messages.length - 1 ? lastMessageRef : undefined}
            className="scroll-mt-3"
          >
            <Bubble
              role={message.role}
              content={message.content}
              error={message.error}
              retryOf={message.retryOf}
              onRetry={retry}
              isFirstItinerary={index === firstItineraryIndex}
              skin={skin}
              destination={trip.destination}
              rawDates={trip.profile?.["dates"]}
              storageKey={trip.id}
              onOpenItinerary={onOpenItinerary}
            />
          </div>
        ))}
        {busy && (
          <div className="luna-step-enter flex items-start gap-3">
            <LunaAvatar skin={skin} size={36} working className="mt-0.5" />
            <div className="max-w-md flex-1 rounded-2xl border border-[#C9A84C]/35 bg-[#F9F5EF]/75 px-4 py-3 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-foreground">
                  {showSlowHint
                    ? waitMessages[Math.min(waitStep, waitMessages.length - 1)]
                    : "Luna está preparando sua resposta…"}
                </span>
                <span className="flex shrink-0 gap-1">
                  <Dot /> <Dot delay="150ms" /> <Dot delay="300ms" />
                </span>
              </div>
              {showSlowHint && (
                <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
                  {waitMessages.map((_, idx) => {
                    const activeStage = Math.min(waitStep, waitMessages.length - 1);
                    return (
                      <span
                        key={idx}
                        className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                          idx <= activeStage ? "bg-[#C9A84C]" : "bg-border"
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border/70 bg-background/80 px-4 pb-4 pt-4 sm:px-6">
        {showUpsell && (
          <div className="mb-3 rounded-2xl border border-primary/20 bg-primary/5 p-3">
            <p className="text-sm font-medium">Quer que eu complete sua viagem?</p>
            <p className="mb-3 text-xs text-muted-foreground">
              Posso sugerir onde ficar e opções de voo para esses passeios.
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["hospedagem", "Sugerir hospedagem"],
                  ["voos", "Ver opções de voo"],
                  ["ambos", "Os dois"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  className="rounded-full border border-primary/30 bg-background px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
                  onClick={() => void handleUpsell(kind)}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-xs text-muted-foreground underline"
                onClick={() => setUpsellHandled(true)}
              >
                Agora não
              </button>
            </div>
          </div>
        )}
        {(swipeOpen || gate) && (
          <div className="mb-3">
            <SwipeFlow
              tripId={trip.id}
              cities={cities}
              broadDestination={trip.destination}
              interests={
                Array.isArray(trip.profile?.["interests"])
                  ? (trip.profile["interests"] as string[])
                  : []
              }
              days={
                typeof trip.profile?.["trip_duration"] === "string"
                  ? (trip.profile["trip_duration"] as string)
                  : ""
              }
              onCancel={() => finishSwipe([])}
              onDone={finishSwipe}
            />
          </div>
        )}
        {!swipeOpen && !gate && !busy && failedItinerary && (
          <div className="mb-3 rounded-2xl border border-[#C9A84C]/40 bg-[#F9F5EF]/80 p-4 text-sm">
            <p className="font-medium text-foreground">
              Quase lá! Não consegui fechar o roteiro no formato certo.
            </p>
            <p className="mt-1 text-muted-foreground">
              Sem ele, o mapa, o PDF e os links de reserva não aparecem. Toque para eu gerar de
              novo.
            </p>
            <button
              type="button"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground shadow-xs transition hover:opacity-90"
              onClick={() =>
                void send(
                  "Monte agora o roteiro completo no formato final (cabeçalho e todas as seções), sem me fazer perguntas.",
                )
              }
            >
              <Sparkles className="size-4" /> Gerar o roteiro de novo
            </button>
          </div>
        )}
        {!swipeOpen && !gate && !busy && quickOptions.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2" aria-label="Respostas rápidas">
            {quickOptions.map((option) => (
              <button
                key={option}
                type="button"
                className="rounded-full border border-primary/40 bg-card px-4 py-2 text-sm text-primary shadow-xs transition hover:bg-primary/10"
                onClick={() => void send(option)}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        {!swipeOpen && !gate && !busy && !hasItinerary && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs text-primary transition hover:bg-primary/10"
              onClick={() => setSwipeOpen(true)}
            >
              <Sparkles className="size-3.5" /> Escolher atrações deslizando (opcional)
            </button>
            {messages.length >= 3 && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                onClick={() =>
                  void send(
                    "Pode decidir o que faltar e montar meu roteiro completo agora. Entregue já o roteiro completo no formato final, sem me fazer mais perguntas.",
                  )
                }
              >
                Montar roteiro completo agora <ArrowRight className="size-3" />
              </button>
            )}
          </div>
        )}
        {hasItinerary && !busy && !showUpsell && !swipeOpen && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {REFINEMENT_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
                onClick={() => void send(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = draft.trim();
            if (!value || busy) return;
            setDraft("");
            void send(value);
          }}
        >
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                const value = draft.trim();
                if (!value || busy) return;
                setDraft("");
                void send(value);
              }
            }}
            placeholder="Escreva para a Luna…"
            rows={2}
            className="min-h-[56px] resize-none rounded-2xl"
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Enviar mensagem"
            className="size-11 rounded-2xl"
            disabled={busy || !draft.trim()}
          >
            <Send className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

function Dot({ delay = "0ms" }: { delay?: string }) {
  return (
    <span
      className="inline-block size-2 animate-bounce rounded-full bg-primary/60"
      style={{ animationDelay: delay }}
    />
  );
}

export function Bubble({
  role,
  content,
  error,
  retryOf,
  onRetry,
  isFirstItinerary = true,
  skin,
  destination,
  rawDates,
  storageKey,
  onOpenItinerary,
}: {
  role: "user" | "assistant";
  content: string;
  error?: boolean | undefined;
  retryOf?: string | undefined;
  onRetry?: (message: string) => void;
  isFirstItinerary?: boolean;
  skin?: SkinId | undefined;
  destination?: string | undefined;
  rawDates?: unknown;
  storageKey?: string | undefined;
  onOpenItinerary?: (() => void) | undefined;
}) {
  if (role === "assistant" && isItineraryMessage(content)) {
    if (!isFirstItinerary) {
      return (
        <div className="flex gap-3">
          <span className="mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="size-4" />
          </span>
          <div className="max-w-[85%] space-y-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
            <p>Roteiro atualizado com essa mudança!</p>
            {onOpenItinerary && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="rounded-xl"
                onClick={onOpenItinerary}
              >
                Abrir aba Viagem <ArrowRight className="ml-1.5 size-3.5" />
              </Button>
            )}
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <ItineraryView
          itinerary={parseItinerary(content)}
          {...(destination ? { destination } : {})}
          rawDates={rawDates}
          {...(storageKey ? { storageKey } : {})}
        />
        {onOpenItinerary && (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="rounded-xl"
              onClick={onOpenItinerary}
            >
              Ver e editar na aba Viagem <ArrowRight className="ml-1.5 size-3.5" />
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex gap-3">
        <span className="mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="size-4" />
        </span>
        <div className="max-w-[85%] space-y-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <p>{content}</p>
          {retryOf && onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/10"
              onClick={() => onRetry(retryOf)}
            >
              <RotateCcw className="mr-1.5 size-3.5" /> Tentar novamente
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex gap-3", role === "user" ? "justify-end" : "justify-start")}>
      {role === "assistant" &&
        (skin ? (
          <LunaAvatar skin={skin} size={36} className="mt-0.5" />
        ) : (
          <LunaLogo size={32} className="mt-1 shrink-0" />
        ))}
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3 shadow-sm",
          role === "user"
            ? "bg-primary text-primary-foreground"
            : "border border-border bg-card text-card-foreground",
        )}
      >
        {role === "user" ? (
          <p className="whitespace-pre-wrap text-sm">{displayUserMessage(content)}</p>
        ) : (
          <Markdown content={splitOptions(content).text} />
        )}
      </div>
      {role === "user" && (
        <span className="mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <Sparkles className="size-4" />
        </span>
      )}
    </div>
  );
}
