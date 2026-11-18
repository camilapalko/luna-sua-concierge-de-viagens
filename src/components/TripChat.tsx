import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Send, Sparkles, AlertCircle, RotateCcw, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "@/components/Markdown";
import { ItineraryView } from "@/components/ItineraryView";
import { LunaLogo } from "@/components/LunaLogo";
import { LunaAvatar } from "@/components/LunaAvatar";
import { useLunaSkin, type SkinId } from "@/lib/luna-skins";
import { SwipeDiscover } from "@/components/SwipeDiscover";
import { isItineraryMessage, parseItinerary } from "@/lib/itinerary";
import { supabase } from "@/integrations/supabase/client";
import { updateTripStatus, type MessageRow, type TripRow } from "@/lib/trips.functions";
import { cn } from "@/lib/utils";

type ChatMessage = Pick<MessageRow, "role" | "content"> & {
  id?: string;
  error?: boolean;
  retryOf?: string;
};

// Depois de quanto tempo "pensando" mostramos um aviso extra de paciência.
// Respostas normais chegam bem antes disso; isso só aparece quando a Luna
// está numa rodada de continuação automática (resposta grande, cortada pelo
// limite de tokens do modelo) ou a API está mais lenta que o normal.
const SLOW_RESPONSE_HINT_MS = 8000;
// Mensagens que se alternam enquanto a Luna monta uma resposta demorada.
const WAIT_MESSAGES = [
  "Roteiros grandes podem levar um pouco mais. Já estou nisso.",
  "Organizando os dias da sua viagem…",
  "Conferindo hospedagem, passeios e restaurantes…",
  "Montando checklist e links de reserva…",
  "Quase lá, só dando os últimos retoques…",
];

export function TripChat({
  trip,
  initialMessages,
  onMessagesChange,
}: {
  trip: TripRow;
  initialMessages: MessageRow[];
  onMessagesChange?: (messages: ChatMessage[]) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSlowHint, setShowSlowHint] = useState(false);
  const [waitStep, setWaitStep] = useState(0);
  const [swipeOpen, setSwipeOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const started = useRef(false);
  const markFinished = useServerFn(updateTripStatus);
  const queryClient = useQueryClient();
  const skin = useLunaSkin([
    trip.destination,
    trip.profile?.["interests"],
    trip.profile?.["budget"],
    trip.profile?.["accommodation_type"],
  ]);

  useEffect(() => {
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
    const ticker = setInterval(() => setWaitStep((step) => step + 1), 7000);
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
      setBusy(true);
      if (message && !options?.skipPush) {
        setMessages((prev) => [...prev, { role: "user", content: message }]);
      }
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Sua sessão expirou. Entre novamente.");

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ tripId: trip.id, message }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          content?: string;
          truncated?: boolean;
          debug?: { finishReason?: string; usage?: Record<string, number> };
        };

        if (!res.ok || !payload.content) {
          throw new Error(payload.error ?? "A Luna não conseguiu responder agora.");
        }

        const full = payload.content;
        setMessages((prev) => [...prev, { role: "assistant", content: full }]);
        if (payload.truncated) {
          const usage = payload.debug?.usage;
          const usageText = usage
            ? ` (tokens: ${usage["completion_tokens"] ?? "?"} de saída, ${usage["prompt_tokens"] ?? "?"} de entrada)`
            : "";
          toast.warning(
            `Resposta pode ter ficado incompleta. Motivo: ${payload.debug?.finishReason ?? "desconhecido"}${usageText}`,
            { duration: 15000 },
          );
        }
        // Recarrega a viagem do banco: sem isso, a aba "Viagem" pode continuar
        // usando os dados carregados antes dessa resposta (por exemplo, se o
        // usuário trocar de aba e voltar, o chat remonta com os dados antigos
        // e "esconde" o roteiro recém-gerado até um refresh manual).
        void queryClient.invalidateQueries({ queryKey: ["trip", trip.id] });
        if (isItineraryMessage(full)) {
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
        toast.error(text);
        // Além do toast (que pode passar despercebido), deixa um aviso visível
        // dentro da própria conversa, com a opção de tentar de novo sem
        // precisar redigitar a mensagem original.
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: text, error: true, ...(message ? { retryOf: message } : {}) },
        ]);
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
    },
    [trip.id, markFinished, queryClient],
  );

  const retry = useCallback(
    (message: string) => {
      void send(message, { skipPush: true });
    },
    [send],
  );

  useEffect(() => {
    if (started.current) return;
    const last = initialMessages[initialMessages.length - 1];
    if (last && last.role === "user") {
      started.current = true;
      void send();
    }
  }, [initialMessages, send]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-4 pt-5 pb-6 sm:px-6">
        {messages.map((message, index) => (
          <Bubble
            key={message.id ?? index}
            role={message.role}
            content={message.content}
            error={message.error}
            retryOf={message.retryOf}
            onRetry={retry}
            isFirstItinerary={index === firstItineraryIndex}
            skin={skin}
          />
        ))}
        {busy && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LunaAvatar skin={skin} size={36} working />
              <span className="flex gap-1">
                <Dot /> <Dot delay="150ms" /> <Dot delay="300ms" />
              </span>
            </div>
            {showSlowHint && (
              <p className="ml-9 text-xs text-muted-foreground/80">
                {WAIT_MESSAGES[waitStep % WAIT_MESSAGES.length]}
              </p>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border/70 bg-background/80 px-4 pb-4 pt-4 sm:px-6">
        {swipeOpen && (
          <div className="mb-3">
            <SwipeDiscover
              destination={trip.destination}
              interests={Array.isArray(trip.profile?.["interests"]) ? (trip.profile["interests"] as string[]) : []}
              days={typeof trip.profile?.["trip_duration"] === "string" ? (trip.profile["trip_duration"] as string) : ""}
              onCancel={() => setSwipeOpen(false)}
              onDone={(liked) => {
                setSwipeOpen(false);
                void send(
                  `Escolhi estas atrações deslizando e quero que o roteiro priorize todas elas: ${liked.join("; ")}.`,
                );
              }}
            />
          </div>
        )}
        {!swipeOpen && !busy && !messages.some((m) => m.role === "assistant" && isItineraryMessage(m.content)) && (
          <button
            type="button"
            className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
            onClick={() => setSwipeOpen(true)}
          >
            <Sparkles className="size-3.5" /> Escolher atrações deslizando (opcional)
          </button>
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
          <Button type="submit" size="icon" className="size-11 rounded-2xl" disabled={busy}>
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
}: {
  role: "user" | "assistant";
  content: string;
  error?: boolean | undefined;
  retryOf?: string | undefined;
  onRetry?: (message: string) => void;
  isFirstItinerary?: boolean;
  skin?: SkinId | undefined;
}) {
  if (role === "assistant" && isItineraryMessage(content)) {
    if (!isFirstItinerary) {
      return (
        <div className="flex gap-3">
          <span className="mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="size-4" />
          </span>
          <div className="max-w-[85%] rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
            Roteiro atualizado com essa mudança, já está refletido na aba{" "}
            <span className="font-medium">Viagem</span>.
          </div>
        </div>
      );
    }
    return <ItineraryView itinerary={parseItinerary(content)} />;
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
          <p className="whitespace-pre-wrap text-sm">{content}</p>
        ) : (
          <Markdown content={content} />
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
