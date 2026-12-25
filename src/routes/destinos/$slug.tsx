import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Compass,
  Copy,
  ExternalLink,
  Lightbulb,
  MapPin,
  Sparkles,
  Sun,
  Wallet,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { LunaPortrait } from "@/components/LunaAvatar";
import { getAffiliatePartnerMeta } from "@/lib/affiliates";
import {
  DESTINATION_GUIDES,
  getDestinationGuideBySlug,
  resolvePartnerLinks,
} from "@/lib/destination-guides";
import { SITE_URL } from "@/lib/site";
import { trackAffiliateClick, trackStep } from "@/lib/funnel";

export const Route = createFileRoute("/destinos/$slug")({
  loader: ({ params }) => {
    const guide = getDestinationGuideBySlug(params.slug);
    return { guide: guide ?? null };
  },
  head: ({ loaderData }) => {
    const guide = loaderData?.guide;
    if (!guide) {
      return {
        meta: [{ title: "Guia não encontrado · Luna" }],
      };
    }
    const title = `Roteiro ${guide.title}: melhor época, dicas e onde ficar · Luna`;
    return {
      meta: [
        { title },
        { name: "description", content: `${guide.tagline} ${guide.intro.slice(0, 110)}` },
        { property: "og:title", content: title },
        { property: "og:description", content: guide.tagline },
      ],
      links: [{ rel: "canonical", href: `${SITE_URL}/destinos/${guide.slug}` }],
    };
  },
  component: DestinationDetailPage,
});

function DestinationDetailPage() {
  const { guide } = Route.useLoaderData();

  if (!guide) {
    return (
      <div className="flex min-h-screen flex-col bg-luna">
        <SiteHeader />
        <main className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
          <p className="font-display text-3xl">Esse guia ainda não está no caderno</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Mas você pode montar o roteiro desse destino agora mesmo conversando com a Luna!
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild className="min-h-11 rounded-2xl px-6">
              <Link to="/chat">Planejar com a Luna</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 rounded-2xl">
              <Link to="/destinos">Ver todos os guias</Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const partnerLinks = resolvePartnerLinks(guide.partnerLinks);
  const otherGuides = DESTINATION_GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: guide.title,
    description: `${guide.tagline} ${guide.intro}`,
    url: `${SITE_URL}/destinos/${guide.slug}`,
  };

  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-10 sm:py-14">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3 rounded-xl">
            <Link to="/destinos">
              <ArrowLeft className="mr-1.5 size-4" /> Todos os destinos
            </Link>
          </Button>

          <header className="card-luna border-[#C9A84C]/35 bg-[#F9F5EF]/75 p-7 sm:p-9">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/40 bg-background/85 px-3 py-1 text-xs text-primary">
                  <MapPin className="size-3.5 text-[#C9A84C]" /> {guide.region}
                </span>
                <h1 className="font-display text-4xl font-normal text-foreground sm:text-5xl">
                  {guide.title}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
                  {guide.tagline}
                </p>
              </div>
              <div className="shrink-0 self-start sm:self-center">
                <LunaPortrait skin={guide.skin} />
              </div>
            </div>

            <div className="mt-6 grid gap-3 border-t border-[#C9A84C]/25 pt-5 sm:grid-cols-3">
              <div className="rounded-xl bg-background/75 p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-primary">
                  <Sun className="size-3.5 text-[#C9A84C]" /> Melhor época
                </p>
                <p className="mt-1 text-sm text-foreground">{guide.bestSeason}</p>
              </div>
              <div className="rounded-xl bg-background/75 p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-primary">
                  <CalendarDays className="size-3.5 text-[#C9A84C]" /> Tempo ideal
                </p>
                <p className="mt-1 text-sm text-foreground">{guide.idealDuration}</p>
              </div>
              <div className="rounded-xl bg-background/75 p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-primary">
                  <Wallet className="size-3.5 text-[#C9A84C]" /> Faixa estimada
                </p>
                <p className="mt-1 text-sm text-foreground">{guide.estimatedDailyBrl}</p>
              </div>
            </div>

            {guide.packageReference ? (
              <div className="mt-4 rounded-xl border border-[#C9A84C]/40 bg-background/75 p-3.5">
                <p className="flex items-center gap-1.5 text-xs text-primary">
                  <Wallet className="size-3.5 text-[#C9A84C]" /> Para comparar
                </p>
                <p className="mt-1 text-sm text-foreground">{guide.packageReference}</p>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#1A2240] p-5 text-[#F9F5EF]">
              <div>
                <p className="font-display text-xl font-normal">
                  Adapte esta rota para os seus dias, origem e estilo
                </p>
                <p className="text-xs text-[#F9F5EF]/75">
                  A Luna ajusta hotéis, ritmo, mapa por dia e orçamento gratuitamente.
                </p>
              </div>
              <Button
                asChild
                className="min-h-11 rounded-xl border border-[#C9A84C]/45 bg-[#F9F5EF] px-5 text-[#1A2240] hover:bg-[#E6E6FA]"
              >
                <Link
                  to="/chat"
                  search={{ destino: guide.chatQuery }}
                  onClick={() =>
                    trackStep("landing_cta", {
                      meta: { local: "guia_destino_topo", destino: guide.slug },
                    })
                  }
                >
                  <Sparkles className="mr-1.5 size-4 text-[#C9A84C]" /> Personalizar meu roteiro
                </Link>
              </Button>
            </div>
          </header>
        </div>

        {/* Visão geral e onde ficar */}
        <section className="card-luna space-y-5 p-7">
          <div>
            <h2 className="font-display text-2xl font-normal">A essência do roteiro</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{guide.intro}</p>
          </div>

          <div className="border-t border-border/60 pt-5">
            <h3 className="font-display text-xl font-normal">Onde montar base</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-foreground/90">
              {guide.idealBases.map((base) => (
                <li key={base} className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#C9A84C]" />
                  <span>{base}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Divisão sugerida de dias */}
        <section className="card-luna p-7">
          <h2 className="flex items-center gap-2 font-display text-2xl font-normal">
            <Compass className="size-5 text-primary" /> Exemplo de ritmo dia a dia
          </h2>
          <ol className="mt-5 space-y-5 border-l border-[#C9A84C]/50 pl-5">
            {guide.sampleDays.map((block) => (
              <li key={block.day} className="relative">
                <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-[#C9A84C]" />
                <p className="text-xs uppercase tracking-widest text-primary">{block.day}</p>
                <h3 className="mt-0.5 font-display text-xl font-normal">{block.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {block.summary}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Segredos da curadoria */}
        <section className="rounded-2xl border border-[#C9A84C]/35 bg-[#F9F5EF]/70 p-7">
          <h2 className="flex items-center gap-2 font-display text-2xl font-normal">
            <Lightbulb className="size-5 text-[#C9A84C]" /> Segredos de planejamento da Luna
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-foreground/90">
            {guide.conciergeSecrets.map((tip) => (
              <li key={tip} className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Links úteis já monetizados */}
        <section className="card-luna p-7">
          <h2 className="font-display text-2xl font-normal">
            Pesquisar tarifas e disponibilidade em {guide.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            A Luna pode receber comissão se você reservar por estes links, sem custo extra para
            você.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {partnerLinks.map((link) => {
              const meta = getAffiliatePartnerMeta(link.url);
              return (
                <div
                  key={link.label}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-muted/40 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-primary">
                        {link.category}
                      </span>
                      <p className="mt-0.5 text-sm text-foreground">{link.label}</p>
                    </div>
                    <Button asChild size="sm" variant="secondary" className="shrink-0 rounded-xl">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackAffiliateClick({
                            url: link.url,
                            placement: `guia_destino:${guide.slug}`,
                            destination: guide.title,
                          })
                        }
                      >
                        Abrir <ExternalLink className="ml-1 size-3.5" />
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
                            toast.success(`Cupom ${meta.coupon} copiado! Use no checkout.`),
                          );
                      }}
                      className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#C9A84C]/45 bg-[#F9F5EF] px-2.5 py-1 text-[11px] text-[#1A2240] transition hover:bg-[#E6E6FA]"
                    >
                      <Copy className="size-3 text-[#C9A84C]" />
                      <span>
                        {meta.discountLabel ? `${meta.discountLabel} · ` : ""}Cupom {meta.coupon}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Outros destinos */}
        <section className="space-y-4 pt-2">
          <h2 className="font-display text-2xl font-normal">Outras rotas para se inspirar</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {otherGuides.map((other) => (
              <Link
                key={other.slug}
                to="/destinos/$slug"
                params={{ slug: other.slug }}
                className="card-luna card-spotlight block p-5"
              >
                <p className="text-xs text-primary">{other.region}</p>
                <p className="mt-1 font-display text-xl font-normal">{other.title}</p>
                <p className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
                  Ver guia <ArrowRight className="size-3" />
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
