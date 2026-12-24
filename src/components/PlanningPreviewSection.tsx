import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Camera,
  Landmark,
  MapPinned,
  Plane,
  Ship,
  Sparkles,
  TrainFront,
  Utensils,
  UtensilsCrossed,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LunaLogo } from "@/components/LunaLogo";
import { trackStep } from "@/lib/funnel";

type ScenarioItem = {
  icon: typeof Plane;
  title: string;
  subtitle: string;
  meta?: string;
  value?: string;
  time?: string;
};

type Scenario = {
  id: string;
  tabLabel: string;
  query: string;
  travelerAsk: string;
  lunaSummary: string;
  logistics: ScenarioItem[];
  dayByDay: ScenarioItem[];
  curatedTips: ScenarioItem[];
};

const SCENARIOS: Scenario[] = [
  {
    id: "italia",
    tabLabel: "Itália de Charme",
    query: "Roma e Costa Amalfitana, Itália",
    travelerAsk: "8 dias entre Roma e Costa Amalfitana em casal, ritmo leve e boa mesa.",
    lunaSummary: "Roteiro equilibrado com trem rápido, ferry costeiro e reservas com vista.",
    logistics: [
      {
        icon: Plane,
        title: "São Paulo → Roma",
        subtitle: "Ida e volta pesquisada · Bagagem e horários confortáveis",
        value: "~R$ 4.850",
      },
      {
        icon: Building2,
        title: "Hotel Poseidon Positano",
        subtitle: "Terraço sobre o mar · 4 noites na Costa Amalfitana",
        value: "~R$ 2.150/noite",
      },
      {
        icon: Ship,
        title: "Trem + Ferry Nápoles → Positano",
        subtitle: "Conexão panorâmica sem estresse de trânsito ou estacionamento",
        value: "~R$ 310",
      },
    ],
    dayByDay: [
      {
        icon: Landmark,
        time: "Dia 2 · 08:30",
        title: "Trastevere e Villa Farnesina",
        subtitle: "Manhã tranquila a pé antes do movimento",
      },
      {
        icon: UtensilsCrossed,
        time: "Dia 5 · 13:00",
        title: "Almoço à beira-mar em Amalfi",
        subtitle: "Marina Grande · Massa fresca ao limão amalfitano",
      },
      {
        icon: Camera,
        time: "Dia 6 · 16:30",
        title: "Jardins de Villa Cimbrone em Ravello",
        subtitle: "Terraço do Infinito na luz dourada da tarde",
      },
    ],
    curatedTips: [
      {
        icon: Utensils,
        title: "Da Adolfo · Laurito",
        subtitle: "Barquinho com peixe vermelho busca você no píer de Positano",
        meta: "Reserva antecipada essencial",
      },
      {
        icon: Ship,
        title: "Travessia para Capri",
        subtitle: "Vá no primeiro ferry e volte no fim da tarde para evitar filas",
        meta: "Links prontos da Ferryhopper",
      },
      {
        icon: MapPinned,
        title: "Guarda-volumes em Nápoles",
        subtitle: "Deixe as malas na estação se quiser almoçar uma pizza autêntica",
        meta: "Parceiros verificados no roteiro",
      },
    ],
  },
  {
    id: "milagres",
    tabLabel: "Nordeste Autêntico",
    query: "São Miguel dos Milagres, Alagoas",
    travelerAsk: "5 dias em São Miguel dos Milagres para descansar a dois, pé na areia.",
    lunaSummary: "Dias guiados pela tábua de marés, jangada exclusiva e jantares intimistas.",
    logistics: [
      {
        icon: Plane,
        title: "Voo direto → Maceió",
        subtitle: "Chegada no início da tarde para subir a Rota Ecológica com luz do dia",
        value: "~R$ 1.290",
      },
      {
        icon: Building2,
        title: "Pousada do Toque",
        subtitle: "Bangalô com jardim e bicicleta · Praia do Toque",
        value: "~R$ 1.680/noite",
      },
      {
        icon: MapPinned,
        title: "Carro Alugado ou Transfer",
        subtitle: "1h40 de Maceió pela estrada litorânea entre coqueirais",
        value: "~R$ 240/dia",
      },
    ],
    dayByDay: [
      {
        icon: Waves,
        time: "Dia 2 · 08:00",
        title: "Piscinas naturais na maré 0.1",
        subtitle: "Jangada credenciada saindo direto da Praia do Toque",
      },
      {
        icon: UtensilsCrossed,
        time: "Dia 3 · 13:30",
        title: "Tarde sem pressa na Praia do Patacho",
        subtitle: "Caminhada pelos bancos de areia e água morna",
      },
      {
        icon: Camera,
        time: "Dia 4 · 16:00",
        title: "Mirante do Alto e pôr do sol",
        subtitle: "Vista completa do mar verde-esmeralda de Milagres",
      },
    ],
    curatedTips: [
      {
        icon: Utensils,
        title: "Restaurante No Quintal",
        subtitle: "Cozinha afetiva alagoana sob as árvores, à luz de velas",
        meta: "Atende opções sem glúten e frutos do mar",
      },
      {
        icon: Waves,
        title: "Segredo da tábua de marés",
        subtitle: "A Luna posiciona o passeio das piscinas no dia de maré mais baixa",
        meta: "Checklist com sapatilha aquática e protetor biodegradável",
      },
      {
        icon: Landmark,
        title: "Santuário do Peixe-Boi",
        subtitle: "Passeio comunitário silencioso pelo Rio Tatuamunha",
        meta: "Agendamento prévio recomendado",
      },
    ],
  },
  {
    id: "japao",
    tabLabel: "Japão Essencial",
    query: "Tóquio e Kyoto, Japão",
    travelerAsk: "11 dias entre Tóquio e Kyoto, cultura, templos e gastronomia local.",
    lunaSummary: "Bairros agrupados por linha de metrô, trem-bala e eSIM ilimitado na chegada.",
    logistics: [
      {
        icon: Plane,
        title: "Brasil → Tóquio (Haneda)",
        subtitle: "Rota com 1 conexão otimizada e chegada próxima ao centro",
        value: "~R$ 7.400",
      },
      {
        icon: Building2,
        title: "The Celestine Kyoto Gion",
        subtitle: "Ao lado dos bairros históricos de Higashiyama · 5 noites",
        value: "~R$ 1.540/noite",
      },
      {
        icon: TrainFront,
        title: "Shinkansen Nozomi",
        subtitle: "Tóquio → Kyoto em 2h15 · Assento lado direito para ver o Monte Fuji",
        value: "~R$ 490",
      },
    ],
    dayByDay: [
      {
        icon: Landmark,
        time: "Dia 3 · 07:30",
        title: "Santuário Meiji e Omotesando",
        subtitle: "Contraste entre floresta silenciosa e arquitetura contemporânea",
      },
      {
        icon: Camera,
        time: "Dia 7 · 07:00",
        title: "Bambuzal de Arashiyama e Tenryu-ji",
        subtitle: "Horário estratégico antes da chegada das excursões",
      },
      {
        icon: UtensilsCrossed,
        time: "Dia 8 · 19:00",
        title: "Passeio noturno por Pontocho e Gion",
        subtitle: "Izakaya intimista às margens do Rio Kamogawa",
      },
    ],
    curatedTips: [
      {
        icon: TrainFront,
        title: "Despacho de malas Takkyubin",
        subtitle: "Seu hotel envia as malas grandes para Kyoto enquanto você viaja leve",
        meta: "Dica prática detalhada no roteiro",
      },
      {
        icon: Utensils,
        title: "Mercado Nishiki · Kyoto",
        subtitle: "Prove matcha artesanal, tamagoyaki e doces sazonais no meio da manhã",
        meta: "Cartão multimoeda e um pouco de iene em espécie",
      },
      {
        icon: MapPinned,
        title: "Ingressos antecipados",
        subtitle: "teamLab e parques esgotam semanas antes: links diretos na Klook",
        meta: "Já organizados na aba Passeios",
      },
    ],
  },
];

const COLUMNS = [
  {
    icon: Plane,
    title: "Logística e Hospedagem",
    text: "Tarifas atuais pesquisadas e hotéis validados com você",
  },
  {
    icon: CalendarDays,
    title: "Roteiro Dia a Dia",
    text: "Ordem inteligente por proximidade, maré e horário ideal",
  },
  {
    icon: MapPinned,
    title: "Curadoria e Segredos",
    text: "Mesas especiais, logística de malas e links oficiais",
  },
];

export function PlanningPreviewSection() {
  const [activeId, setActiveId] = useState<string>(SCENARIOS[0]!.id);
  const sectionRef = useRef<HTMLElement>(null);
  const cardsContainerRef = useRef<HTMLDivElement>(null);

  const scenario = SCENARIOS.find((s) => s.id === activeId) ?? SCENARIOS[0]!;

  // Entrada coreografada na rolagem (GSAP ScrollTrigger)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(".preview-reveal", {
        y: 26,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 78%",
          once: true,
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  // Micro-transição GSAP ao alternar o cenário de destino
  useEffect(() => {
    const container = cardsContainerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".scenario-item",
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, stagger: 0.04, ease: "power2.out" },
      );
    }, container);

    return () => ctx.revert();
  }, [activeId]);

  return (
    <section ref={sectionRef} className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <div className="preview-reveal mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/35 bg-secondary/75 px-3.5 py-1.5 text-xs text-primary">
          <Sparkles className="size-3.5 text-[#C9A84C]" /> Do seu pedido ao roteiro pronto
        </span>
        <h2 className="mt-4 font-display text-3xl font-normal sm:text-4xl">
          Veja o que você vai receber no seu planejamento
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Alterne entre os exemplos abaixo para espiar o nível de detalhe de cada entrega.
        </p>
      </div>

      {/* Seletor interativo de cenários */}
      <div
        role="tablist"
        aria-label="Exemplos de roteiros da Luna"
        className="preview-reveal mt-7 flex flex-wrap items-center justify-center gap-2"
      >
        {SCENARIOS.map((item) => {
          const selected = item.id === scenario.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(item.id)}
              className={`min-h-10 rounded-full border px-4 py-2 text-xs transition ${
                selected
                  ? "border-[#C9A84C] bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card/80 text-foreground/80 hover:border-[#C9A84C]/45 hover:bg-card"
              }`}
            >
              {item.tabLabel}
            </button>
          );
        })}
      </div>

      {/* Barra simulando o diálogo com a Luna */}
      <div className="preview-reveal card-luna mx-auto mt-7 flex max-w-4xl flex-col justify-between gap-4 border-[#C9A84C]/35 bg-[#F9F5EF]/70 p-5 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Você conta para a Luna:</p>
          <p className="rounded-2xl bg-primary/10 px-3.5 py-2 text-sm text-foreground">
            “{scenario.travelerAsk}”
          </p>
          <div className="flex items-center gap-2 pt-0.5 text-xs text-primary">
            <LunaLogo size={20} />
            <span>{scenario.lunaSummary}</span>
          </div>
        </div>
        <Button asChild size="sm" className="min-h-10 shrink-0 rounded-xl px-4">
          <Link
            to="/chat"
            search={{ destino: scenario.query }}
            onClick={() =>
              trackStep("landing_cta", { meta: { local: "vitrine_roteiro", cenario: scenario.id } })
            }
          >
            Usar como base <ArrowRight className="ml-1.5 size-3.5" />
          </Link>
        </Button>
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground md:hidden">
        Deslize para o lado para ver as 3 entregas →
      </p>

      <div
        ref={cardsContainerRef}
        className="preview-reveal no-scrollbar mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 md:mt-8 md:grid md:snap-none md:grid-cols-3 md:gap-6 md:overflow-visible md:pb-0"
      >
        <div className="flex h-full w-[86%] shrink-0 snap-center flex-col md:w-auto md:shrink md:snap-align-none">
          <ColumnHeading
            icon={COLUMNS[0]!.icon}
            title={COLUMNS[0]!.title}
            text={COLUMNS[0]!.text}
          />
          <div className="card-luna card-spotlight mt-4 flex-1 space-y-3 p-4">
            {scenario.logistics.map((item) => (
              <div
                key={item.title}
                className="scenario-item flex items-start gap-3 rounded-xl bg-muted/60 p-3"
              >
                <item.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm leading-snug text-foreground">{item.title}</p>
                    <span className="shrink-0 text-xs text-primary">{item.value}</span>
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex h-full w-[86%] shrink-0 snap-center flex-col md:w-auto md:shrink md:snap-align-none">
          <ColumnHeading
            icon={COLUMNS[1]!.icon}
            title={COLUMNS[1]!.title}
            text={COLUMNS[1]!.text}
          />
          <div className="card-luna card-spotlight mt-4 flex-1 space-y-3 p-4">
            {scenario.dayByDay.map((item) => (
              <div
                key={item.title}
                className="scenario-item flex items-start gap-3 rounded-xl bg-muted/60 p-3"
              >
                <item.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-wide text-primary">{item.time}</p>
                  <p className="text-sm leading-snug text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex h-full w-[86%] shrink-0 snap-center flex-col md:w-auto md:shrink md:snap-align-none">
          <ColumnHeading
            icon={COLUMNS[2]!.icon}
            title={COLUMNS[2]!.title}
            text={COLUMNS[2]!.text}
          />
          <div className="card-luna card-spotlight mt-4 flex-1 space-y-3 p-4">
            {scenario.curatedTips.map((item) => (
              <div
                key={item.title}
                className="scenario-item flex items-start gap-3 rounded-xl bg-muted/60 p-3"
              >
                <item.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                    {item.subtitle}
                  </p>
                  <p className="mt-1 text-xs text-[#4A819A]">{item.meta}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ColumnHeading({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Plane;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-[#C9A84C]/30 bg-secondary text-primary">
        <Icon className="size-5" />
      </span>
      <div>
        <h3 className="font-display text-lg font-normal">{title}</h3>
        <p className="text-xs leading-snug text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
