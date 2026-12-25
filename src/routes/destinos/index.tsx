import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Compass, MapPin, Sparkles, Wallet } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { LunaAvatar } from "@/components/LunaAvatar";
import { DESTINATION_GUIDES, type DestinationGuide } from "@/lib/destination-guides";
import { trackStep } from "@/lib/funnel";
import { SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/destinos/")({
  head: () => ({
    meta: [
      { title: "Guias de Destinos e Roteiros · Luna" },
      {
        name: "description",
        content:
          "Explore guias editoriais da Luna para Costa Amalfitana, Portugal, Milagres, Ilhas Gregas, Japão e Mendoza, e personalize cada roteiro para as suas datas.",
      },
      { property: "og:title", content: "Guias de Destinos e Roteiros · Luna" },
      {
        property: "og:description",
        content:
          "Melhor época, duração ideal, segredos de curadoria e roteiros sob medida no Brasil e no mundo.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/destinos` }],
  }),
  component: DestinosCatalogPage,
});

const FILTERS: Array<"Todos" | DestinationGuide["continentFilter"]> = [
  "Todos",
  "Brasil",
  "Europa",
  "Ásia",
  "América do Sul",
];

function DestinosCatalogPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Todos");

  const visible =
    filter === "Todos"
      ? DESTINATION_GUIDES
      : DESTINATION_GUIDES.filter((g) => g.continentFilter === filter);

  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:py-16">
        <header className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/40 bg-[#F9F5EF]/80 px-3.5 py-1.5 text-xs text-primary backdrop-blur-[14px]">
            <Compass className="size-3.5 text-[#C9A84C]" /> Caderno editorial de rotas
          </span>
          <h1 className="mt-4 font-display text-4xl font-normal sm:text-5xl">
            Destinos curados pela Luna
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Inspire-se com nossas rotas favoritas pelo Brasil e pelo mundo. Você pode explorar as
            dicas práticas de cada guia ou adaptar qualquer roteiro para as suas datas e orçamento.
          </p>
        </header>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {FILTERS.map((item) => {
            const active = item === filter;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`min-h-10 rounded-full border px-4 py-1.5 text-xs transition ${
                  active
                    ? "border-[#C9A84C] bg-[#1A2240] text-[#F9F5EF]"
                    : "border-border bg-card/85 text-foreground/80 hover:border-[#C9A84C]/45"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((guide) => (
            <article
              key={guide.slug}
              className="card-luna card-spotlight flex flex-col justify-between border-[#C9A84C]/30 p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/35 bg-[#F9F5EF]/80 px-3 py-1 text-xs text-primary">
                    <MapPin className="size-3 text-[#C9A84C]" /> {guide.region}
                  </span>
                  <LunaAvatar skin={guide.skin} size={38} />
                </div>

                <h2 className="mt-4 font-display text-2xl font-normal text-foreground">
                  <Link
                    to="/destinos/$slug"
                    params={{ slug: guide.slug }}
                    className="hover:text-primary"
                  >
                    {guide.title}
                  </Link>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {guide.tagline}
                </p>

                <div className="mt-4 space-y-1.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <CalendarDays className="size-3.5 shrink-0 text-primary" />
                    <span>
                      {guide.idealDuration} · {guide.bestSeason}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Wallet className="size-3.5 shrink-0 text-[#C9A84C]" />
                    <span>{guide.estimatedDailyBrl}</span>
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <Button asChild variant="secondary" size="sm" className="flex-1 rounded-xl">
                  <Link to="/destinos/$slug" params={{ slug: guide.slug }}>
                    Ler guia completo
                  </Link>
                </Button>
                <Button asChild size="sm" className="flex-1 rounded-xl">
                  <Link
                    to="/chat"
                    search={{ destino: guide.chatQuery }}
                    onClick={() =>
                      trackStep("landing_cta", {
                        meta: { local: "catalogo_destinos", destino: guide.slug },
                      })
                    }
                  >
                    Personalizar <ArrowRight className="ml-1 size-3.5" />
                  </Link>
                </Button>
              </div>
            </article>
          ))}
        </div>

        <section className="card-luna mt-14 flex flex-col items-center justify-between gap-4 border-[#C9A84C]/35 bg-[#F9F5EF]/70 p-7 text-center sm:flex-row sm:text-left">
          <div>
            <p className="font-display text-2xl font-normal">
              Quer planejar outro destino em qualquer lugar do mundo?
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              A Luna monta roteiros personalizados para qualquer cidade, praia, serra ou país.
            </p>
          </div>
          <Button asChild className="min-h-11 shrink-0 rounded-2xl px-6">
            <Link to="/chat">
              <Sparkles className="mr-1.5 size-4" /> Planejar meu destino
            </Link>
          </Button>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
