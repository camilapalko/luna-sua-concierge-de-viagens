import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { trackStep } from "@/lib/funnel";
import {
  Sparkles,
  MessagesSquare,
  Compass,
  CheckCircle2,
  ArrowRight,
  MapPin,
  FileDown,
  CalendarRange,
  Plane,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LunaHeroCarousel } from "@/components/LunaHeroCarousel";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useSession } from "@/hooks/useSession";
import { SITE_URL } from "@/lib/site";

// O globo 3D (cobe) e a vitrine (gsap) são pesados e ficam abaixo da dobra:
// só são baixados e montados quando a pessoa chega perto deles na página.
const LunaGlobeSection = lazy(() =>
  import("@/components/LunaGlobeSection").then((m) => ({ default: m.LunaGlobeSection })),
);
const PlanningPreviewSection = lazy(() =>
  import("@/components/PlanningPreviewSection").then((m) => ({
    default: m.PlanningPreviewSection,
  })),
);

function LazyOnView({ children, minHeight }: { children: ReactNode; minHeight: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "700px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={show ? undefined : { minHeight }}>
      {show ? <Suspense fallback={<div style={{ minHeight }} />}>{children}</Suspense> : null}
    </div>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        name: "description",
        content:
          "A Luna é sua concierge digital de viagens: conte seus desejos e receba um roteiro personalizado dia a dia, com sugestões de hospedagem, passeios, restaurantes e links para suas reservas.",
      },
      { property: "og:title", content: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        property: "og:description",
        content:
          "Conte seus desejos e receba um roteiro sob medida com itinerário dia a dia, mapa, checklist e links de reserva.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
  }),
  component: Home,
});

const HIGHLIGHTS = [
  { icon: CalendarRange, label: "Roteiro dia a dia" },
  { icon: MapPin, label: "Mapa por dia" },
  { icon: FileDown, label: "PDF, Agenda e checklist" },
];

const STEPS = [
  {
    icon: MessagesSquare,
    title: "Conte seus desejos",
    text: "Responda perguntas rápidas sobre destino, datas, estilo e interesses, ou descreva com suas palavras.",
  },
  {
    icon: Compass,
    title: "Receba sugestões sob medida",
    text: "A Luna pesquisa valores atuais e monta em etapas: rotas, hospedagem, passeios e restaurantes para o seu perfil.",
  },
  {
    icon: CheckCircle2,
    title: "Valide e aproveite",
    text: "Você aprova cada etapa e recebe o roteiro completo com mapa, agenda, checklist e links diretos para reservar.",
  },
];

const FAQ = [
  {
    q: "Como funciona a Luna?",
    a: "Você conversa com a Luna em um bate-papo. Ela faz perguntas rápidas sobre a sua viagem e, a partir do seu perfil, monta o planejamento em etapas, sempre esperando sua validação antes de avançar.",
  },
  {
    q: "Quanto custa?",
    a: "O planejamento com a Luna é gratuito enquanto estamos em fase inicial. Você só paga pelas reservas que decidir fazer diretamente nos sites oficiais e parceiros.",
  },
  {
    q: "A Luna faz a reserva por mim?",
    a: "Não. A Luna sugere e organiza cada parte do roteiro. No final, você recebe links de busca já preparados para conferir preços atuais e concluir cada reserva com segurança.",
  },
  {
    q: "Ela ajuda com viagens internacionais?",
    a: "Sim. A Luna cobre destinos no Brasil e no mundo, incluindo orientações sobre documentação, vistos, vacinas e costumes locais para você confirmar antes de embarcar.",
  },
  {
    q: "Quanto tempo leva para ter o roteiro?",
    a: "Depende do tamanho da viagem. Roteiros enxutos ficam prontos em poucos minutos; viagens longas com várias cidades são construídas passo a passo, no seu ritmo.",
  },
  {
    q: "Posso compartilhar ou salvar na agenda?",
    a: "Sim. Você pode enviar o link público direto no WhatsApp para quem viaja com você, baixar o PDF para usar offline e exportar os dias para o Google Agenda ou Apple Calendar.",
  },
];

function Home() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);

  // Rede de segurança pós-OAuth: se a pessoa respondeu o questionário no /chat,
  // fez login com Google e o provedor devolveu para "/" em vez de "/chat",
  // retoma automaticamente a criação da viagem sem ela precisar clicar de novo.
  useEffect(() => {
    if (loading || !session) return;
    try {
      if (window.localStorage.getItem("luna:intake-pendente")) {
        void navigate({ to: "/chat", replace: true });
      }
    } catch {
      // ignora bloqueio de localStorage
    }
  }, [loading, session, navigate]);
  const heroCtaRef = useRef<HTMLDivElement>(null);
  const flightLineRef = useRef<SVGPathElement>(null);
  const flightPlaneRef = useRef<HTMLDivElement>(null);
  const stepsSectionRef = useRef<HTMLElement>(null);

  // Coreografia GSAP: abertura editorial do Hero, rota de voo no ScrollTrigger e efeito magnético
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Atualiza coordenadas do reflexo dourado (spotlight border) nos cards
    function handleSpotlight(e: PointerEvent) {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(".card-spotlight");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      target.style.setProperty("--my", `${e.clientY - rect.top}px`);
    }
    root.addEventListener("pointermove", handleSpotlight);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return () => root.removeEventListener("pointermove", handleSpotlight);
    }

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // 1. Entrada em cascata do Hero
      gsap.from(".hero-stagger", {
        y: 22,
        opacity: 0,
        duration: 0.78,
        stagger: 0.09,
        ease: "power3.out",
      });
      gsap.from(".hero-stage-enter", {
        y: 28,
        opacity: 0,
        scale: 0.97,
        duration: 0.95,
        delay: 0.15,
        ease: "power3.out",
      });

      // 2. Rota de voo dourada desenhada no scroll em "Como funciona"
      const path = flightLineRef.current;
      const stepsEl = stepsSectionRef.current;
      if (path && stepsEl) {
        const len = path.getTotalLength();
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: stepsEl,
            start: "top 72%",
            end: "bottom 68%",
            scrub: 0.7,
          },
        });
      }

      if (flightPlaneRef.current && stepsEl) {
        gsap.fromTo(
          flightPlaneRef.current,
          { xPercent: 0, opacity: 0.4 },
          {
            xPercent: 210,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: stepsEl,
              start: "top 72%",
              end: "bottom 68%",
              scrub: 0.7,
            },
          },
        );
      }

      if (stepsEl) {
        gsap.from(".step-card-reveal", {
          y: 28,
          opacity: 0,
          duration: 0.68,
          stagger: 0.15,
          ease: "power3.out",
          scrollTrigger: {
            trigger: stepsEl,
            start: "top 78%",
            once: true,
          },
        });
      }
    }, root);

    // 3. Micro-atração magnética sutil no botão principal do Hero (desktop)
    const ctaWrap = heroCtaRef.current;
    let cleanupMagnet: (() => void) | undefined;
    if (ctaWrap) {
      const xTo = gsap.quickTo(ctaWrap, "x", { duration: 0.35, ease: "power3.out" });
      const yTo = gsap.quickTo(ctaWrap, "y", { duration: 0.35, ease: "power3.out" });
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        const r = ctaWrap.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        xTo(dx * 0.14);
        yTo(dy * 0.18);
      };
      const onLeave = () => {
        xTo(0);
        yTo(0);
      };
      ctaWrap.addEventListener("pointermove", onMove);
      ctaWrap.addEventListener("pointerleave", onLeave);
      cleanupMagnet = () => {
        ctaWrap.removeEventListener("pointermove", onMove);
        ctaWrap.removeEventListener("pointerleave", onLeave);
      };
    }

    return () => {
      root.removeEventListener("pointermove", handleSpotlight);
      cleanupMagnet?.();
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="relative min-h-screen overflow-x-clip bg-luna">
      <SiteHeader />

      <main>
        {/* HERO EDITORIAL COM PALCO 3D */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 sm:py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="hero-stagger inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/40 bg-[#F9F5EF]/80 px-3.5 py-1.5 text-xs font-normal text-primary shadow-xs backdrop-blur-[14px]">
              <Sparkles className="size-3.5 text-[#C9A84C]" /> Sua concierge digital de viagens
            </span>
            <h1 className="hero-stagger mt-5 font-display text-4xl leading-[1.08] sm:text-5xl md:text-6xl">
              Viagens inteligentes,
              <br />
              <span className="italic text-primary">memórias inesquecíveis.</span>
            </h1>
            <p className="hero-stagger mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
              A Luna é a amiga experiente que adora planejar viagens. Ela entende o seu estilo,
              pesquisa referências reais e organiza tudo em um roteiro completo, com mapa, agenda,
              checklist e links para suas reservas.
            </p>
            <div className="hero-stagger mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <div ref={heroCtaRef} className="inline-block w-full sm:w-auto">
                <Button
                  asChild
                  size="lg"
                  className="min-h-12 w-full rounded-2xl px-7 shadow-[0_12px_28px_-10px_rgba(74,129,154,0.55)] transition hover:shadow-[0_16px_34px_-10px_rgba(74,129,154,0.68)] sm:w-auto"
                >
                  <Link
                    to="/chat"
                    onClick={() => trackStep("landing_cta", { meta: { local: "topo" } })}
                  >
                    Começar meu planejamento <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              </div>
              {session ? (
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="min-h-12 w-full rounded-2xl sm:w-auto"
                >
                  <Link to="/minhas-viagens">Minhas viagens</Link>
                </Button>
              ) : null}
            </div>

            <ul
              aria-label="O que está incluído"
              className="hero-stagger mt-7 flex flex-wrap items-center gap-2.5 text-xs text-foreground/85"
            >
              {HIGHLIGHTS.map((item) => (
                <li
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/35 bg-card/80 px-3.5 py-2 backdrop-blur-xs"
                >
                  <item.icon className="size-3.5 text-primary" />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="hero-stage-enter">
            <LunaHeroCarousel />
          </div>
        </section>

        {/* COMO FUNCIONA · ROTA DE VOO ANIMADA NO SCROLL */}
        <section ref={stepsSectionRef} className="mx-auto max-w-6xl px-4 py-14 sm:py-18">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-xs uppercase tracking-widest text-primary">Passo a passo</p>
            <h2 className="mt-2 font-display text-3xl font-normal sm:text-4xl">Como funciona</h2>
          </div>

          {/* Trilha de voo dourada conectando os 3 passos no desktop */}
          <div className="relative mx-auto mt-8 hidden max-w-4xl md:block" aria-hidden="true">
            <svg viewBox="0 0 900 56" fill="none" className="h-14 w-full overflow-visible">
              <path
                d="M 40 36 C 220 4, 340 52, 450 28 C 560 4, 680 52, 860 22"
                stroke="rgba(201, 168, 76, 0.22)"
                strokeWidth="1.5"
                strokeDasharray="5 6"
              />
              <path
                ref={flightLineRef}
                d="M 40 36 C 220 4, 340 52, 450 28 C 560 4, 680 52, 860 22"
                stroke="#C9A84C"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <div
              ref={flightPlaneRef}
              className="pointer-events-none absolute left-[12%] top-2 inline-flex size-8 items-center justify-center rounded-full border border-[#C9A84C]/50 bg-[#F9F5EF] text-[#1A2240] shadow-sm"
            >
              <Plane className="size-3.5 text-[#4A819A]" />
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:mt-2 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <article key={step.title} className="step-card-reveal card-luna card-spotlight p-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-[#C9A84C]/35 bg-secondary text-primary">
                    <step.icon className="size-5" />
                  </span>
                  <span className="font-display text-2xl italic text-[#C9A84C]">0{index + 1}</span>
                </div>
                <p className="mt-5 text-xs uppercase tracking-widest text-primary">
                  Passo {index + 1}
                </p>
                <h3 className="mt-1 font-display text-2xl font-normal">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* GLOBO 3D INTERATIVO DE DESTINOS */}
        <LazyOnView minHeight={640}>
          <LunaGlobeSection />
        </LazyOnView>

        {/* VITRINE VIVA INTERATIVA DE ROTEIROS */}
        <LazyOnView minHeight={640}>
          <PlanningPreviewSection />
        </LazyOnView>

        {/* FAQ */}
        <div className="luna-night-sky relative isolate overflow-hidden">
          <section className="mx-auto max-w-3xl px-4 pb-8 pt-14 sm:pt-16">
            <h2 className="text-center font-display text-3xl font-normal sm:text-4xl">
              Perguntas frequentes
            </h2>
            <Accordion type="single" collapsible className="card-luna mt-8 px-6">
              {FAQ.map((item) => (
                <AccordionItem key={item.q} value={item.q}>
                  <AccordionTrigger className="faq-plus min-h-12 text-left font-display text-lg font-normal hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          {/* CHAMADA FINAL EDITORIAL NOTURNA COM CONSTELAÇÕES DOURADAS */}
          <section className="relative px-4 pb-20 pt-4 text-night-foreground sm:pb-24">
            <div className="relative mx-auto max-w-4xl px-8 py-10 text-center sm:px-12">
              <span className="relative inline-flex items-center gap-1.5 rounded-full border border-night-gold/45 bg-night-foreground/12 px-3.5 py-1 text-xs text-night-foreground/90 backdrop-blur-sm">
                <Sparkles className="size-3.5 text-night-gold" /> Planejamento gratuito
              </span>
              <h2 className="relative mt-4 font-display text-3xl font-normal text-night-foreground sm:text-4xl">
                Vamos planejar sua próxima viagem?
              </h2>
              <p className="relative mx-auto mt-3 max-w-md text-sm leading-relaxed text-night-foreground/85">
                Leva menos de dois minutos para contar seus desejos, e você só entra na conta na
                hora de salvar o roteiro completo.
              </p>
              <Button
                asChild
                size="lg"
                className="relative mt-7 min-h-12 w-full rounded-2xl border border-night-gold/50 bg-night-foreground px-8 text-night hover:bg-lavender sm:w-auto"
              >
                <Link
                  to="/chat"
                  onClick={() => trackStep("landing_cta", { meta: { local: "rodape" } })}
                >
                  Começar meu planejamento <ArrowRight className="ml-1.5 size-4" />
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
