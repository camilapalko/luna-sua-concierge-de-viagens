import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Check, Sparkles, X, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/SiteHeader";
import { LunaLogo } from "@/components/LunaLogo";
import { LunaAvatar } from "@/components/LunaAvatar";
import { useLunaSkin, type SkinId } from "@/lib/luna-skins";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  INTAKE_QUESTIONS,
  previousQuestionIndex,
  profileSummary,
  formatAnswer,
  intakeProgress,
  progressLabel,
  questionPrompt,
  questionSuggestions,
  toggleMultiOption,
  DATES_UNKNOWN,
  type Answers,
} from "@/lib/intake";
import { createTrip } from "@/lib/trips.functions";
import { getMyProfile } from "@/lib/profile.functions";
import { parseQuickStart } from "@/lib/quick-start.functions";
import { suggestRoutes, type RouteSuggestions } from "@/lib/routes.functions";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { PENDING_INTAKE_KEY, PENDING_INTAKE_META } from "@/lib/pending-intake";
import { trackStep } from "@/lib/funnel";
import { isBroadDestination } from "@/lib/destination-scope";

// Atalhos pra quem ja sabe o que quer e nao quer responder pergunta por
// pergunta -- ficam escondidos atras de um link opcional (ver
// QuickStartPanel), pra nao poluir a tela de quem prefere o fluxo normal.
// Cada chip preenche de uma vez varios campos do intake (os mesmos que o
// modo "conte com suas palavras" tenta extrair via IA em quick-start.functions.ts),
// e o fluxo pula direto pra proxima pergunta que ainda falta responder.
const QUICK_START_PRESETS: Array<{ label: string; answers: Answers }> = [
  {
    label: "Lua de mel romântica",
    answers: {
      service_type: "Viagem Completa",
      travelers: "Em casal",
      budget: "Luxo",
      interests: ["Gastronomia", "Relaxamento"],
    },
  },
  {
    label: "Mochilão econômico",
    answers: {
      service_type: "Viagem Completa",
      travelers: "Sozinho(a)",
      budget: "Econômico",
      interests: ["Natureza & Aventura", "Cultura & História"],
    },
  },
  {
    label: "Praia em família",
    answers: {
      service_type: "Viagem Completa",
      destination: "Nordeste Brasileiro",
      travelers: "Família",
      budget: "Moderado",
      interests: ["Relaxamento"],
    },
  },
  {
    label: "Fim de semana com amigos",
    answers: {
      service_type: "Viagem Completa",
      travelers: "Amigos",
      budget: "Moderado",
      interests: ["Vida Noturna", "Gastronomia"],
    },
  },
];

const STORAGE_KEY = PENDING_INTAKE_KEY;
// Rascunho do questionário, salvo a cada resposta neste navegador.
const DRAFT_KEY = "luna:intake-rascunho";
const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const LET_LUNA_CHOOSE = "Pode escolher a rota por mim";

function readDraft(): Answers | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { answers?: Answers; savedAt?: number };
    const fresh = Date.now() - (parsed.savedAt ?? 0) < DRAFT_MAX_AGE_MS;
    if (!fresh || !parsed.answers || Object.keys(parsed.answers).length === 0) {
      window.localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    return parsed.answers;
  } catch {
    return null;
  }
}

function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignora bloqueio de localStorage
  }
}

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const Route = createFileRoute("/chat")({
  validateSearch: (search: Record<string, unknown>): { destino?: string } => {
    const raw = typeof search["destino"] === "string" ? search["destino"].trim().slice(0, 120) : "";
    return raw ? { destino: raw } : {};
  },
  head: () => ({
    meta: [
      { title: "Planejar viagem com a Luna" },
      {
        name: "description",
        content:
          "Responda algumas perguntas e a Luna monta um roteiro personalizado para a sua próxima viagem.",
      },
      { property: "og:title", content: "Planejar viagem com a Luna" },
      {
        property: "og:description",
        content: "Conte seus desejos de viagem e receba um roteiro sob medida.",
      },
    ],
  }),
  component: ChatPage,
});

// nextQuestionIndex (de @/lib/intake) so pula perguntas ESCONDIDAS pela
// condicao `skip` -- ele nao verifica se a pergunta ja tem resposta. Isso
// funciona bem no fluxo normal (uma pergunta de cada vez, sempre em ordem),
// mas quebra quando varias respostas sao preenchidas de uma vez fora de
// ordem (perfil salvo ou os atalhos de inicio rapido abaixo): a tela ficava
// presa mostrando de novo a primeira pergunta, mesmo ja tendo uma resposta
// pra ela. Esta versao pula tanto as escondidas quanto as ja respondidas.
function nextUnansweredIndex(answers: Answers): number {
  for (let i = 0; i < INTAKE_QUESTIONS.length; i++) {
    const q = INTAKE_QUESTIONS[i]!;
    if (q.skip?.(answers)) continue;
    if (answers[q.id] === undefined) return i;
  }
  return INTAKE_QUESTIONS.length;
}

function ChatPage() {
  const navigate = useNavigate();
  const { destino: preselectedDestino } = Route.useSearch();
  const { session, loading } = useSession();
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [textValue, setTextValue] = useState("");
  const [multi, setMulti] = useState<string[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [creating, setCreating] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);
  const [usedProfileDefaults, setUsedProfileDefaults] = useState(false);
  const [quickStartOpen, setQuickStartOpen] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [parsingQuickText, setParsingQuickText] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const submitted = useRef(false);
  const profileApplied = useRef(false);
  const preselectedApplied = useRef(false);
  // Registra "intake_iniciado" uma vez so por visita a esta tela.
  const intakeStartTracked = useRef(false);

  const fetchProfile = useServerFn(getMyProfile);
  const parseQuickStartText = useServerFn(parseQuickStart);
  const profileQuery = useQuery({
    queryKey: ["my-profile", session?.user.id],
    queryFn: () => fetchProfile(),
    enabled: Boolean(session),
    staleTime: 60_000,
  });

  const suggestRoutesFn = useServerFn(suggestRoutes);
  const [routeOptions, setRouteOptions] = useState<string[] | null>(null);
  const [routesUnavailable, setRoutesUnavailable] = useState(false);
  const [resumedDraft, setResumedDraft] = useState(false);
  const [understood, setUnderstood] = useState<string[]>([]);
  const routeRequest = useRef<{ key: string; promise: Promise<RouteSuggestions> } | null>(null);
  const progressPeak = useRef(0);
  const question = INTAKE_QUESTIONS[index];
  const answeredCount = INTAKE_QUESTIONS.filter((q) => answers[q.id] !== undefined).length;
  // A barra nunca anda para trás quando uma resposta abre uma pergunta nova.
  const progress = Math.max(progressPeak.current, intakeProgress(answers));
  useEffect(() => {
    progressPeak.current = answeredCount === 0 ? 0 : progress;
  }, [progress, answeredCount]);
  // A Luna veste a skin do tema da viagem (praia, neve, aventura...) assim que
  // o destino/interesses aparecem; antes disso, a próxima da rotação.
  const skin = useLunaSkin([
    answers["destination"],
    answers["destination_specifics"],
    answers["interests"],
    answers["budget"],
    answers["accommodation_type"],
  ]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [index]);

  // Quando a pessoa vem do Globo 3D ou da Vitrine da Home (/chat?destino=...),
  // já preenche o destino escolhido e avança direto para a próxima pergunta.
  useEffect(() => {
    if (preselectedApplied.current || !preselectedDestino) return;
    if (index !== 0 || Object.keys(answers).length > 0) return;
    if (window.localStorage.getItem(STORAGE_KEY)) return;
    preselectedApplied.current = true;
    const initial: Answers = {
      service_type: "Viagem Completa",
      destination: preselectedDestino,
    };
    setAnswers(initial);
    setIndex(nextUnansweredIndex(initial));
  }, [preselectedDestino, index, answers]);

  // As rotas levam uns 20 segundos na IA. Por isso o pedido sai assim que há
  // destino e duração, enquanto a pessoa responde o resto; no passo "Rota" elas
  // costumam já estar prontas.
  const routeDestination = String(answers["destination"] ?? "");
  const routeDuration = String(answers["trip_duration"] ?? answers["dates"] ?? "");
  const wantsRoutes =
    answers["destination_specifics"] === "Pode montar a rota pra mim" &&
    answers["route_choice"] === undefined;
  const requestRoutes = useCallback((): Promise<RouteSuggestions> => {
    const key = `${routeDestination}|${routeDuration}`;
    if (routeRequest.current?.key !== key) {
      const promise = suggestRoutesFn({
        data: {
          destination: routeDestination.slice(0, 120),
          duration: routeDuration.slice(0, 60),
        },
      }).catch((): RouteSuggestions => ({ routes: [], status: "unavailable" }));
      routeRequest.current = { key, promise };
    }
    return routeRequest.current.promise;
  }, [routeDestination, routeDuration, suggestRoutesFn]);

  useEffect(() => {
    if (!wantsRoutes || !routeDestination || !routeDuration || routeDuration === DATES_UNKNOWN) {
      return;
    }
    void requestRoutes();
  }, [wantsRoutes, routeDestination, routeDuration, requestRoutes]);

  useEffect(() => {
    if (question?.id !== "route_choice") return;
    let alive = true;
    setRouteOptions(null);
    setRoutesUnavailable(false);
    // Passou de 12 segundos nesta tela: libera a pessoa em vez de prender.
    const giveUp = setTimeout(() => {
      if (alive) setRoutesUnavailable(true);
    }, 12_000);
    void requestRoutes().then((result) => {
      if (!alive) return;
      clearTimeout(giveUp);
      if (result.status === "single") answer(routeDestination);
      else if (result.status === "ok") {
        setRoutesUnavailable(false);
        setRouteOptions(result.routes);
      } else setRoutesUnavailable(true);
    });
    return () => {
      alive = false;
      clearTimeout(giveUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

  // Retoma o rascunho de quem saiu ou recarregou no meio do questionário.
  const draftChecked = useRef(false);
  useEffect(() => {
    if (draftChecked.current) return;
    draftChecked.current = true;
    if (preselectedDestino || window.localStorage.getItem(STORAGE_KEY)) return;
    const draft = readDraft();
    if (!draft) return;
    const nextIndex = nextUnansweredIndex(draft);
    if (nextIndex >= INTAKE_QUESTIONS.length) {
      clearDraft();
      return;
    }
    profileApplied.current = true;
    intakeStartTracked.current = true;
    setAnswers(draft);
    setIndex(nextIndex);
    setResumedDraft(true);
  }, [preselectedDestino]);

  // Salva a cada resposta. Só depois da primeira resposta da própria pessoa.
  useEffect(() => {
    if (!intakeStartTracked.current || submitted.current) return;
    if (Object.keys(answers).length === 0) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ answers, savedAt: Date.now() }));
    } catch {
      // ignora bloqueio de localStorage
    }
  }, [answers]);

  function restartIntake() {
    clearDraft();
    progressPeak.current = 0;
    setResumedDraft(false);
    setUnderstood([]);
    setAnswers({});
    setIndex(0);
  }

  // Pré-preenche com as preferências salvas em "Meu perfil" (companhia
  // aérea, restrições alimentares, hospedagem, ritmo) numa viagem nova —
  // assim quem já tem um perfil não precisa responder tudo de novo toda
  // vez. Só roda uma vez, só se o intake ainda estiver no começo (evita
  // atropelar quem já está respondendo, ou o fluxo de retomada pós-login,
  // que tem prioridade e é tratado no efeito de STORAGE_KEY abaixo).
  useEffect(() => {
    if (profileApplied.current) return;
    if (!profileQuery.data) return;
    if (intakeStartTracked.current) return;
    if (window.localStorage.getItem(STORAGE_KEY)) return;

    const { defaults, milesPrograms } = profileQuery.data;
    const hasDefaults = Object.keys(defaults).length > 0;
    const hasMiles = milesPrograms.length > 0;
    if (!hasDefaults && !hasMiles) return;

    profileApplied.current = true;
    // Preserva respostas já preenchidas pela URL (?destino=...) sem sobrescrevê-las
    const merged: Answers = {
      ...defaults,
      __hasMiles: hasMiles ? "yes" : "no",
      ...answers,
    };
    setAnswers(merged);
    setIndex(nextUnansweredIndex(merged));
    setUsedProfileDefaults(true);
  }, [profileQuery.data, answers]);

  function ignoreProfileDefaults() {
    profileApplied.current = true;
    setUsedProfileDefaults(false);
    const base: Answers = preselectedDestino
      ? { service_type: "Viagem Completa", destination: preselectedDestino }
      : {};
    setAnswers(base);
    setIndex(nextUnansweredIndex(base));
  }

  // Usada tanto pelos chips de ideia pronta quanto pelo modo "conte com suas
  // palavras" (depois da IA extrair o que der) -- as duas formas de atalho
  // convergem pra essa mesma funcao, preenchendo varias respostas de uma vez
  // e pulando direto pra proxima pergunta que ainda falta.
  function applyQuickStart(partial: Answers) {
    if (Object.keys(partial).length === 0) return;
    profileApplied.current = true;
    if (!intakeStartTracked.current) {
      intakeStartTracked.current = true;
      trackStep("intake_iniciado", { meta: { modo: "atalho" } });
    }
    const merged: Answers = { ...answers, ...partial };
    setAnswers(merged);
    const nextIndex = nextUnansweredIndex(merged);
    setIndex(nextIndex);
    // Mostra o que foi entendido, para a pessoa conferir sem adivinhar.
    setUnderstood(
      INTAKE_QUESTIONS.filter(
        (q) => partial[q.id] !== undefined && partial[q.id] !== DATES_UNKNOWN,
      ).map((q) => formatAnswer(partial[q.id])),
    );
    setQuickStartOpen(false);
    setQuickText("");
    if (nextIndex >= INTAKE_QUESTIONS.length) void finish(merged);
  }

  async function submitQuickText() {
    const text = quickText.trim();
    if (!text) return;
    setParsingQuickText(true);
    try {
      const partial = await parseQuickStartText({ data: { text } });
      if (Object.keys(partial).length === 0) {
        toast.error(
          "Não consegui identificar nada certeiro nessa descrição. Tente uma ideia pronta ou responda as perguntas normalmente.",
        );
        return;
      }
      applyQuickStart(partial as Answers);
    } catch {
      toast.error("Não consegui processar agora. Tente de novo.");
    } finally {
      setParsingQuickText(false);
    }
  }

  const finish = useCallback(
    async (finalAnswers: Answers) => {
      if (submitted.current) return;
      submitted.current = true;
      // Viagem so de passeios: descarta respostas de voo/hospedagem que possam
      // ter vindo do perfil salvo, pra nao irem pro resumo nem pro perfil da viagem.
      if (finalAnswers["service_type"] !== "Viagem Completa") {
        const cleaned: Answers = { ...finalAnswers };
        for (const k of [
          "flight_time_pref",
          "airline_pref",
          "airline_name",
          "usar_milhas",
          "connections_pref",
          "accommodation_type",
        ])
          delete cleaned[k];
        finalAnswers = cleaned;
      }

      // Respostas que deixaram de valer depois de um "Voltar" não vão para a viagem.
      finalAnswers = { ...finalAnswers };
      if (finalAnswers["dates"] !== DATES_UNKNOWN) {
        delete finalAnswers["trip_duration"];
        delete finalAnswers["travel_month"];
      }
      if (!isBroadDestination(finalAnswers["destination"])) {
        delete finalAnswers["destination_specifics"];
        delete finalAnswers["route_choice"];
      }
      if (finalAnswers["route_choice"] === LET_LUNA_CHOOSE) delete finalAnswers["route_choice"];

      if (!session) {
        trackStep("login_pedido");
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(finalAnswers));
        clearDraft();
        void navigate({ to: "/auth", search: { redirect: "/chat" } });
        return;
      }

      setCreating(true);
      setCreateFailed(false);
      try {
        const { tripId } = await createTrip({
          data: {
            destination: String(finalAnswers["destination"] ?? "Destino a definir"),
            origin: finalAnswers["origin"] ? String(finalAnswers["origin"]) : null,
            profile: finalAnswers as Record<string, string | string[]>,
            firstMessage: profileSummary(finalAnswers, profileQuery.data?.milesPrograms ?? []),
          },
        });
        window.localStorage.removeItem(STORAGE_KEY);
        clearDraft();
        trackStep("viagem_criada", {
          tripId,
          meta: { servico: String(finalAnswers["service_type"] ?? "") },
        });
        void navigate({ to: "/minhas-viagens/$tripId", params: { tripId } });
      } catch (error) {
        submitted.current = false;
        setCreating(false);
        setCreateFailed(true);
        // Preserva as respostas para a pessoa tentar de novo sem perder o questionário
        setAnswers(finalAnswers);
        setIndex(INTAKE_QUESTIONS.length);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(finalAnswers));
        } catch {
          // ignora bloqueio de localStorage
        }
        console.error("createTrip:", error);
        toast.error("Não consegui criar sua viagem agora. Suas respostas continuam guardadas.");
      }
    },
    [navigate, session, profileQuery.data],
  );

  // Retoma o intake respondido antes do login sem descartar respostas se houver
  // falha momentânea de rede na hora de criar a viagem.
  useEffect(() => {
    if (loading || !session || submitted.current) return;
    // Quem confirmou o e-mail em outro aparelho não tem as respostas neste
    // navegador: elas vêm guardadas na própria conta desde o cadastro.
    const fromAccount: unknown = session.user.user_metadata?.[PENDING_INTAKE_META];
    const stored =
      window.localStorage.getItem(STORAGE_KEY) ??
      (typeof fromAccount === "string" ? fromAccount : null);
    if (!stored) return;
    window.localStorage.removeItem(STORAGE_KEY);
    let parsed: Answers;
    try {
      parsed = JSON.parse(stored) as Answers;
    } catch {
      return;
    }
    setAnswers(parsed);
    setIndex(INTAKE_QUESTIONS.length);
    void (async () => {
      // Limpa a cópia da conta antes de criar, para nunca criar a viagem duas vezes.
      if (fromAccount) {
        await supabase.auth
          .updateUser({ data: { [PENDING_INTAKE_META]: null } })
          .catch(() => undefined);
      }
      await finish(parsed);
    })();
  }, [loading, session, finish]);

  function answer(value: string | string[]) {
    if (!question) return;
    if (!intakeStartTracked.current) {
      intakeStartTracked.current = true;
      trackStep("intake_iniciado", { meta: { modo: "perguntas" } });
    }
    const next: Answers = { ...answers, [question.id]: value };
    setAnswers(next);
    setTextValue("");
    setMulti([]);
    setStart("");
    setEnd("");
    // Usa nextUnansweredIndex (nao o nextQuestionIndex puro) pra tambem
    // pular perguntas que ja tenham resposta -- isso importa quando um chip
    // de inicio rapido, o perfil salvo, ou um "Voltar" deixou respostas
    // preenchidas mais a frente na fila. Sem isso, a tela voltava a exibir
    // como "pendente" uma pergunta que a pessoa (ou o atalho) ja respondeu,
    // contrariando a mesma regra que o prompt da Luna segue no chat: nunca
    // repetir uma pergunta que ja foi respondida.
    const nextIndex = nextUnansweredIndex(next);
    setIndex(nextIndex);
    if (nextIndex >= INTAKE_QUESTIONS.length) {
      trackStep("intake_concluido", { meta: { servico: String(next["service_type"] ?? "") } });
      void finish(next);
    }
  }

  // Deixa corrigir uma resposta anterior sem precisar recomeçar o intake
  // inteiro do zero. Pré-preenche o campo com o que já foi respondido antes
  // (quando dá pra fazer isso de forma simples) pra ficar fácil só confirmar
  // de novo ou ajustar.
  function goBack() {
    if (index <= 0) return;
    const prevIndex = previousQuestionIndex(answers, index - 1);
    const prevQuestion = INTAKE_QUESTIONS[prevIndex];
    setTextValue("");
    setMulti([]);
    setStart("");
    setEnd("");
    if (prevQuestion) {
      const existing = answers[prevQuestion.id];
      if (prevQuestion.type === "text" && typeof existing === "string") setTextValue(existing);
      if (prevQuestion.type === "multi" && Array.isArray(existing)) setMulti(existing);
    }
    setIndex(prevIndex);
  }

  const done = index >= INTAKE_QUESTIONS.length;

  return (
    <div className="min-h-screen bg-luna">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        {usedProfileDefaults && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> Já preenchi algumas respostas com as
              preferências do seu{" "}
              <Link to="/perfil" className="underline underline-offset-2">
                perfil
              </Link>
              .
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl"
              onClick={ignoreProfileDefaults}
            >
              <X className="mr-1 size-3.5" /> Não usar nesta viagem
            </Button>
          </div>
        )}
        {resumedDraft && !done && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> Retomei de onde você parou.
            </span>
            <Button variant="ghost" size="sm" className="rounded-xl" onClick={restartIntake}>
              Começar do zero
            </Button>
          </div>
        )}
        <div className="sticky top-[61px] z-20 -mx-4 mb-6 border-b border-border/50 bg-background/90 px-4 py-3 backdrop-blur">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{done ? "Tudo pronto para montar seu roteiro" : progressLabel(progress)}</span>
            {!done && answeredCount > 0 && <span>Respostas salvas</span>}
          </div>
          <Progress
            aria-label="Progresso do planejamento da viagem"
            value={done ? 100 : progress}
            className="h-1.5"
          />
        </div>

        <div className="space-y-6">
          {INTAKE_QUESTIONS.slice(0, index).map((q) =>
            answers[q.id] === undefined ? null : (
              <div key={q.id} className="space-y-3">
                <LunaBubble text={questionPrompt(q, answers)} skin={skin} />
                <div className="flex justify-end">
                  <p className="max-w-[80%] rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground">
                    {formatAnswer(answers[q.id])}
                  </p>
                </div>
              </div>
            ),
          )}

          {question && !done && (
            <div key={question.id} className="luna-step-enter space-y-4">
              {index > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  className="-ml-2 min-h-11 rounded-xl text-muted-foreground"
                  onClick={goBack}
                >
                  <ArrowLeft className="mr-1 size-4" /> Voltar
                </Button>
              )}
              {answeredCount <= 2 && !usedProfileDefaults && (
                <QuickStartPanel
                  open={quickStartOpen}
                  onToggle={() => setQuickStartOpen((v) => !v)}
                  onPickPreset={applyQuickStart}
                  quickText={quickText}
                  onQuickTextChange={setQuickText}
                  onSubmitText={submitQuickText}
                  loading={parsingQuickText}
                />
              )}

              {understood.length > 0 && (
                <div className="rounded-2xl border border-[#C9A84C]/35 bg-[#F9F5EF]/75 px-4 py-3 text-sm">
                  <p className="text-xs text-primary">Já anotei</p>
                  <p className="mt-0.5 text-foreground">{understood.join(" · ")}</p>
                </div>
              )}

              <LunaBubble text={questionPrompt(question, answers)} skin={skin} />

              {question.type === "single" && (
                <ChipRow options={question.options ?? []} onPick={(value) => answer(value)} />
              )}

              {question.type === "multi" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {(question.options ?? []).map((option) => {
                      const active = multi.includes(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            setMulti((prev) => toggleMultiOption(question.id, prev, option))
                          }
                          className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm transition ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card hover:bg-secondary"
                          }`}
                        >
                          {active && <Check className="mr-1.5 inline size-3.5" />}
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    className="min-h-11 rounded-xl px-6"
                    disabled={multi.length === 0}
                    onClick={() => answer(multi)}
                  >
                    Continuar
                  </Button>
                </div>
              )}

              {question.type === "text" && (
                <div className="space-y-3">
                  {question.id === "route_choice" && routeOptions === null && (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      {routesUnavailable ? (
                        "As ideias estão demorando. Escreva as cidades ou deixe comigo:"
                      ) : (
                        <>
                          <Loader2 className="size-4 animate-spin text-primary" /> Pensando em rotas
                          pra você. Leva alguns segundos…
                        </>
                      )}
                    </p>
                  )}
                  <ChipRow
                    options={
                      question.id === "route_choice"
                        ? [
                            ...(routeOptions ?? []),
                            ...(routeOptions || routesUnavailable ? [LET_LUNA_CHOOSE] : []),
                          ]
                        : questionSuggestions(question, answers)
                    }
                    onPick={(value) => answer(value)}
                    subtle
                  />
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!textValue.trim()) return;
                      answer(textValue.trim());
                    }}
                  >
                    <Input
                      value={textValue}
                      onChange={(event) => setTextValue(event.target.value)}
                      placeholder={question.placeholder ?? "Escreva aqui"}
                      className="min-h-11 rounded-xl"
                    />
                    <Button
                      type="submit"
                      className="min-h-11 rounded-xl px-5"
                      disabled={!textValue.trim()}
                    >
                      Enviar
                    </Button>
                  </form>
                </div>
              )}

              {question.type === "dates" && (
                <div className="card-luna flex flex-wrap items-end gap-3 p-4">
                  <label className="min-w-[148px] flex-1 text-sm sm:flex-none">
                    <span className="mb-1 block text-muted-foreground">Ida</span>
                    <Input
                      type="date"
                      min={todayIso()}
                      value={start}
                      onChange={(event) => setStart(event.target.value)}
                      className="min-h-11 rounded-xl"
                    />
                  </label>
                  <label className="min-w-[148px] flex-1 text-sm sm:flex-none">
                    <span className="mb-1 block text-muted-foreground">Volta</span>
                    <Input
                      type="date"
                      min={start || undefined}
                      value={end}
                      onChange={(event) => setEnd(event.target.value)}
                      className="min-h-11 rounded-xl"
                    />
                  </label>
                  <Button
                    className="min-h-11 rounded-xl px-5"
                    disabled={!start || !end || start < todayIso() || end < start}
                    onClick={() => answer(`${formatDate(start)} a ${formatDate(end)}`)}
                  >
                    Confirmar datas
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 rounded-xl"
                    onClick={() => answer(DATES_UNKNOWN)}
                  >
                    Ainda não sei
                  </Button>
                </div>
              )}
            </div>
          )}

          {done && (
            <div className="card-luna flex flex-wrap items-center justify-between gap-3 p-6">
              <div className="flex items-center gap-3">
                {creating ? (
                  <Loader2 className="size-5 animate-spin text-primary" />
                ) : (
                  <LunaLogo size={36} />
                )}
                <p className="text-sm text-muted-foreground">
                  {createFailed
                    ? "Tivemos uma oscilação ao salvar sua viagem, mas suas respostas estão guardadas."
                    : session
                      ? "Perfeito! Estou organizando tudo e já começo o seu planejamento…"
                      : "Só falta entrar na sua conta para eu salvar essa viagem e continuar."}
                </p>
              </div>
              {createFailed && session && (
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => void finish(answers)}
                >
                  Tentar novamente
                </Button>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </main>
    </div>
  );
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function LunaBubble({ text, skin }: { text: string; skin: SkinId }) {
  return (
    <div className="flex gap-3">
      <LunaAvatar skin={skin} size={40} className="mt-0.5" />
      <p className="max-w-[85%] rounded-2xl border border-border bg-card px-4 py-3 text-sm">
        {text}
      </p>
    </div>
  );
}

// Painel opcional de atalho: fica escondido atras de um link, so aparece na
// primeira pergunta, e some assim que a pessoa usa um dos dois caminhos --
// combina os "chips de ideia pronta" (instantaneo, sem IA) com o "conte com
// suas palavras" (texto livre, interpretado por IA em quick-start.functions.ts)
// no mesmo espaco compacto, pra nao duplicar UI nem poluir a tela de quem
// prefere so responder as perguntas normalmente.
function QuickStartPanel({
  open,
  onToggle,
  onPickPreset,
  quickText,
  onQuickTextChange,
  onSubmitText,
  loading,
}: {
  open: boolean;
  onToggle: () => void;
  onPickPreset: (answers: Answers) => void;
  quickText: string;
  onQuickTextChange: (value: string) => void;
  onSubmitText: () => void;
  loading: boolean;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-2 hover:underline"
      >
        {open
          ? "Prefiro responder as perguntas"
          : "✨ Já sei o que eu quero, quero ir direto ao ponto"}
      </button>
      {open && (
        <div className="card-luna mt-2 space-y-3 p-4">
          <p className="text-xs text-muted-foreground">
            Escolha uma ideia pra começar mais rápido, ou descreva com suas palavras:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_START_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onPickPreset(preset.answers)}
                className="inline-flex min-h-11 items-center rounded-full border border-dashed border-border bg-background px-4 py-2 text-sm transition hover:bg-secondary"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmitText();
            }}
          >
            <Input
              value={quickText}
              onChange={(event) => onQuickTextChange(event.target.value)}
              placeholder="Ex.: lua de mel de 5 dias em Paris, orçamento alto, focada em gastronomia"
              className="min-h-11 rounded-xl"
              disabled={loading}
            />
            <Button
              type="submit"
              className="min-h-11 rounded-xl px-5"
              disabled={!quickText.trim() || loading}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : "Usar"}
            </Button>
          </form>
          {loading && (
            <p role="status" className="text-xs text-muted-foreground">
              Lendo a sua descrição. Leva alguns segundos…
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ChipRow({
  options,
  onPick,
  subtle,
}: {
  options: string[];
  onPick: (value: string) => void;
  subtle?: boolean;
}) {
  if (options.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onPick(option)}
          className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm transition hover:bg-secondary ${
            subtle ? "border-dashed border-border bg-background" : "border-border bg-card"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
