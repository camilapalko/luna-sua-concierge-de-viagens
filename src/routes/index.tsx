import { createFileRoute, Link } from "@tanstack/react-router";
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
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LunaHeroCarousel } from "@/components/LunaHeroCarousel";
import { PlanningPreviewSection } from "@/components/PlanningPreviewSection";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useSession } from "@/hooks/useSession";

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
  }),
  component: Home,
});

const HIGHLIGHTS = [
  { icon: CalendarRange, label: "Roteiro dia a dia" },
  { icon: MapPin, label: "Mapa por dia" },
  { icon: FileDown, label: "PDF e checklist" },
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
    text: "A Luna monta o planejamento em etapas: rotas, hospedagem, passeios e restaurantes para o seu perfil.",
  },
  {
    icon: CheckCircle2,
    title: "Valide e aproveite",
    text: "Você aprova cada etapa e recebe o roteiro completo com mapa, checklist e links diretos para reservar.",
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
    q: "Posso mudar depois?",
    a: "Sempre. Sua viagem fica salva em 'Minhas viagens' e você pode retomar a conversa ou editar atividades a qualquer momento.",
  },
];

function Home() {
  const { session } = useSession();
  return (
    <div className="min-h-screen bg-luna">
      <SiteHeader />

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/35 bg-secondary/75 px-3.5 py-1.5 text-xs font-normal text-primary">
              <Sparkles className="size-3.5 text-[#C9A84C]" /> Sua concierge digital de viagens
            </span>
            <h1 className="mt-5 font-display text-4xl leading-tight sm:text-5xl md:text-6xl">
              Viagens inteligentes,
              <br />
              <span className="italic text-primary">memórias inesquecíveis.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
              A Luna é a amiga experiente que adora planejar viagens. Ela entende o seu estilo,
              sugere cada etapa e organiza tudo em um roteiro completo, com mapa, checklist e links
              para suas reservas.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild size="lg" className="min-h-12 w-full rounded-2xl sm:w-auto">
                <Link
                  to="/chat"
                  onClick={() => trackStep("landing_cta", { meta: { local: "topo" } })}
                >
                  Começar meu planejamento <ArrowRight className="ml-1 size-4" />
                </Link>
              </Button>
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
              className="mt-7 flex flex-wrap items-center gap-2.5 text-xs text-foreground/85"
            >
              {HIGHLIGHTS.map((item) => (
                <li
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/35 bg-card/75 px-3.5 py-2"
                >
                  <item.icon className="size-3.5 text-primary" />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
          <LunaHeroCarousel />
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
          <h2 className="text-center font-display text-3xl font-normal sm:text-4xl">
            Como funciona
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <article key={step.title} className="card-luna p-7">
                <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-[#C9A84C]/30 bg-secondary text-primary">
                  <step.icon className="size-5" />
                </span>
                <p className="mt-5 text-xs font-medium uppercase tracking-widest text-primary">
                  Passo {index + 1}
                </p>
                <h3 className="mt-1 font-display text-2xl font-normal">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <PlanningPreviewSection />

        <section className="mx-auto max-w-3xl px-4 py-14 sm:py-16">
          <h2 className="text-center font-display text-3xl font-normal sm:text-4xl">
            Perguntas frequentes
          </h2>
          <Accordion type="single" collapsible className="card-luna mt-8 px-6">
            {FAQ.map((item) => (
              <AccordionItem key={item.q} value={item.q}>
                <AccordionTrigger className="min-h-12 text-left font-display text-lg font-normal">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-24">
          <div className="rounded-3xl border border-[#C9A84C]/30 bg-gradient-to-br from-primary/15 via-secondary/50 to-accent/40 p-8 text-center sm:p-10">
            <h2 className="font-display text-3xl font-normal">
              Vamos planejar sua próxima viagem?
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Leva menos de dois minutos para contar seus desejos, e você só entra na conta na hora
              de salvar o roteiro.
            </p>
            <Button asChild size="lg" className="mt-6 min-h-12 w-full rounded-2xl sm:w-auto">
              <Link
                to="/chat"
                onClick={() => trackStep("landing_cta", { meta: { local: "rodape" } })}
              >
                Começar meu planejamento
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
