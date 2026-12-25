import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import createGlobe from "cobe";
import { ArrowRight, CalendarDays, Compass, Globe2, MapPin, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TicketPerforation } from "@/components/TicketPerforation";
import { trackStep } from "@/lib/funnel";

type GlobeDestination = {
  id: string;
  name: string;
  region: string;
  query: string;
  coords: [number, number];
  season: string;
  duration: string;
  vibe: string;
  highlights: string[];
};

const SAO_PAULO: [number, number] = [-23.55, -46.63];

const DESTINATIONS: GlobeDestination[] = [
  {
    id: "italia",
    name: "Costa Amalfitana e Capri",
    region: "Itália · Mediterrâneo",
    query: "Costa Amalfitana e Capri, Itália",
    coords: [40.63, 14.6],
    season: "Maio, junho e setembro",
    duration: "7 a 9 dias",
    vibe: "Vilarejos à beira-mar, ferries panorâmicos e mesas com vista para o Tirreno.",
    highlights: [
      "Travessia de barco entre Positano, Amalfi e Capri",
      "Jantar em Ravello ao pôr do sol",
      "Hotéis de charme fora do fluxo apressado",
    ],
  },
  {
    id: "portugal",
    name: "Lisboa, Sintra e Porto",
    region: "Portugal · Europa",
    query: "Lisboa e Porto, Portugal",
    coords: [38.72, -9.14],
    season: "Abril a outubro",
    duration: "7 a 10 dias",
    vibe: "Miradouros dourados, trem confortável para o norte e adegas históricas no Douro.",
    highlights: [
      "Bairros caminháveis entre Chiado, Príncipe Real e Alfama",
      "Bate-volta sem correria a Sintra e Cascais",
      "Rota de trem para o Porto com degustação à beira-rio",
    ],
  },
  {
    id: "milagres",
    name: "São Miguel dos Milagres",
    region: "Alagoas · Brasil de Charme",
    query: "São Miguel dos Milagres, Alagoas",
    coords: [-9.26, -35.37],
    season: "Setembro a março",
    duration: "5 a 6 dias",
    vibe: "Mar morno de recifes, coqueirais silenciosos e pousadas pé na areia para desacelerar.",
    highlights: [
      "Piscinas naturais na maré baixa com jangada local",
      "Praia do Patacho e Toque em ritmo tranquilo",
      "Gastronomia autoral alagoana à luz de velas",
    ],
  },
  {
    id: "grecia",
    name: "Milos e Santorini",
    region: "Ilhas Gregas · Egeu",
    query: "Milos e Santorini, Grécia",
    coords: [36.39, 25.46],
    season: "Maio, junho e setembro",
    duration: "8 a 10 dias",
    vibe: "Falésias brancas de Sarakiniko, vilas de pescadores e entardeceres sobre a caldeira.",
    highlights: [
      "Combinação equilibrada de ferries entre Atenas, Milos e Santorini",
      "Passeio de veleiro pelas enseadas azul-turquesa",
      "Hospedagem em Imerovigli com vista livre e silêncio",
    ],
  },
  {
    id: "japao",
    name: "Kyoto e Tóquio",
    region: "Japão · Ásia Milenar",
    query: "Tóquio e Kyoto, Japão",
    coords: [35.01, 135.76],
    season: "Março a maio e outubro a novembro",
    duration: "10 a 14 dias",
    vibe: "Jardins zen, templos ao amanhecer, trem-bala pontual e bairros vibrantes.",
    highlights: [
      "Manhãs silenciosas em Arashiyama e Fushimi Inari",
      "Experiência em ryokan tradicional com jantar kaiseki",
      "Logística simples de trem-bala e malas despachadas",
    ],
  },
  {
    id: "mendoza",
    name: "Mendoza e Cordilheira",
    region: "Argentina · América do Sul",
    query: "Mendoza, Argentina",
    coords: [-32.89, -68.84],
    season: "Março a maio e setembro a novembro",
    duration: "4 a 6 dias",
    vibe: "Vinhedos aos pés dos Andes nevados, almoços harmonizados e lodges intimistas.",
    highlights: [
      "Roteiro entre Vale de Uco e Luján de Cuyo com motorista",
      "Almoço de etapas em vinícolas boutique com reserva prévia",
      "Dia de contemplação na alta montanha andina",
    ],
  },
];

// Converte latitude/longitude em ângulos phi/theta esperados pelo globo cobe
function locationToAngles(lat: number, lng: number): [number, number] {
  return [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];
}

export function LunaGlobeSection() {
  const [selectedId, setSelectedId] = useState<string>(DESTINATIONS[0]!.id);
  const [webglReady, setWebglReady] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerInteracting = useRef<number | null>(null);
  const pointerDelta = useRef(0);
  const targetAngles = useRef<[number, number]>(locationToAngles(...DESTINATIONS[0]!.coords));
  const currentAngles = useRef<[number, number]>(locationToAngles(...DESTINATIONS[0]!.coords));
  const activeDestRef = useRef<GlobeDestination>(DESTINATIONS[0]!);

  const active = DESTINATIONS.find((d) => d.id === selectedId) ?? DESTINATIONS[0]!;

  useEffect(() => {
    activeDestRef.current = active;
    targetAngles.current = locationToAngles(...active.coords);
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = canvas.offsetWidth || 380;
    let rafId = 0;
    let globe: ReturnType<typeof createGlobe> | null = null;

    const onResize = () => {
      if (canvas) width = canvas.offsetWidth || 380;
    };
    window.addEventListener("resize", onResize);

    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      globe = createGlobe(canvas, {
        devicePixelRatio: dpr,
        width: width * dpr,
        height: width * dpr,
        phi: currentAngles.current[0],
        theta: currentAngles.current[1],
        dark: 0.08,
        diffuse: 1.35,
        mapSamples: 14000,
        mapBrightness: 5.5,
        baseColor: [0.976, 0.961, 0.937],
        markerColor: [0.788, 0.659, 0.298],
        glowColor: [0.902, 0.902, 0.98],
        arcColor: [0.788, 0.659, 0.298],
        arcWidth: 0.55,
        arcHeight: 0.26,
        markers: [
          { location: SAO_PAULO, size: 0.045, color: [0.29, 0.506, 0.604] },
          ...DESTINATIONS.map((d) => ({
            location: d.coords,
            size: d.id === activeDestRef.current.id ? 0.085 : 0.048,
            color: (d.id === activeDestRef.current.id
              ? [0.788, 0.659, 0.298]
              : [0.29, 0.506, 0.604]) as [number, number, number],
          })),
        ],
        arcs: [
          {
            from: SAO_PAULO,
            to: activeDestRef.current.coords,
            color: [0.788, 0.659, 0.298],
          },
        ],
      });
    } catch {
      setWebglReady(false);
      window.removeEventListener("resize", onResize);
      return;
    }

    const tick = () => {
      if (!globe) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const [targetPhi, targetTheta] = targetAngles.current;
      if (pointerInteracting.current === null && !reducedMotion) {
        // Suaviza o giro em direção ao destino escolhido com leve deriva orgânica
        const distPhi = targetPhi + pointerDelta.current - currentAngles.current[0];
        currentAngles.current[0] += distPhi * 0.075;
        currentAngles.current[1] += (targetTheta - currentAngles.current[1]) * 0.075;
      } else {
        currentAngles.current[0] = targetPhi + pointerDelta.current;
        currentAngles.current[1] = targetTheta;
      }

      const dest = activeDestRef.current;
      globe.update({
        width: width * dpr,
        height: width * dpr,
        phi: currentAngles.current[0],
        theta: currentAngles.current[1],
        markers: [
          { location: SAO_PAULO, size: 0.045, color: [0.29, 0.506, 0.604] },
          ...DESTINATIONS.map((d) => ({
            location: d.coords,
            size: d.id === dest.id ? 0.088 : 0.046,
            color: (d.id === dest.id ? [0.788, 0.659, 0.298] : [0.29, 0.506, 0.604]) as [
              number,
              number,
              number,
            ],
          })),
        ],
        arcs: [
          {
            from: SAO_PAULO,
            to: dest.coords,
            color: [0.788, 0.659, 0.298],
          },
        ],
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      globe?.destroy();
    };
  }, []);

  function pickDestination(id: string) {
    pointerDelta.current = 0;
    setSelectedId(id);
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/35 bg-secondary/75 px-3.5 py-1.5 text-xs text-primary">
          <Globe2 className="size-3.5 text-[#C9A84C]" /> Curadoria global e Brasil de charme
        </span>
        <h2 className="mt-4 font-display text-3xl font-normal sm:text-4xl">
          Gire o mundo e inspire sua próxima rota
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Toque em um destino para ver como a Luna pensa a logística, a melhor época e o ritmo de
          cada viagem saindo do Brasil.
        </p>
      </div>

      {/* Pílulas de destinos */}
      <div
        role="tablist"
        aria-label="Destinos em destaque da Luna"
        className="mt-8 flex flex-wrap items-center justify-center gap-2"
      >
        {DESTINATIONS.map((dest) => {
          const isSelected = dest.id === active.id;
          return (
            <button
              key={dest.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => pickDestination(dest.id)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 py-2 text-xs transition ${
                isSelected
                  ? "border-[#C9A84C] bg-[#1A2240] text-[#F9F5EF] shadow-sm"
                  : "border-border bg-card/85 text-foreground/80 hover:border-[#C9A84C]/50 hover:bg-card"
              }`}
            >
              <MapPin className={`size-3.5 ${isSelected ? "text-[#C9A84C]" : "text-primary"}`} />
              {dest.name}
            </button>
          );
        })}
      </div>

      <div className="mt-10 grid items-center gap-8 lg:grid-cols-12">
        {/* Palco do Globo 3D */}
        <div className="relative mx-auto flex aspect-square w-full max-w-[380px] items-center justify-center lg:col-span-6 lg:max-w-[430px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 -z-10 rounded-full bg-gradient-to-tr from-[#4A819A]/20 via-[#E6E6FA]/70 to-[#C9A84C]/25 blur-2xl"
          />
          {webglReady ? (
            <canvas
              ref={canvasRef}
              aria-label={`Globo 3D interativo destacando a rota do Brasil até ${active.name}`}
              onPointerDown={(e) => {
                pointerInteracting.current = e.clientX;
                if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
              }}
              onPointerUp={() => {
                pointerInteracting.current = null;
                if (canvasRef.current) canvasRef.current.style.cursor = "grab";
              }}
              onPointerOut={() => {
                pointerInteracting.current = null;
                if (canvasRef.current) canvasRef.current.style.cursor = "grab";
              }}
              onPointerMove={(e) => {
                if (pointerInteracting.current !== null) {
                  const delta = e.clientX - pointerInteracting.current;
                  pointerInteracting.current = e.clientX;
                  pointerDelta.current += delta / 180;
                }
              }}
              className="h-full w-full cursor-grab touch-pan-y select-none transition-opacity duration-500"
            />
          ) : (
            <div className="card-luna flex h-72 w-72 flex-col items-center justify-center rounded-full p-6 text-center">
              <Compass className="size-10 text-[#C9A84C]" />
              <p className="mt-3 font-display text-xl">{active.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{active.region}</p>
            </div>
          )}
          <span className="pointer-events-none absolute bottom-3 rounded-full border border-[#C9A84C]/35 bg-[#F9F5EF]/80 px-3 py-1 text-[11px] text-[#1A2240]/80 backdrop-blur-[14px]">
            Arraste o globo para girar · Rota saindo do Brasil
          </span>
        </div>

        {/* Cartão-postal editorial do destino selecionado */}
        <div className="lg:col-span-6">
          <article
            key={active.id}
            className="luna-step-enter card-luna card-spotlight border-[#C9A84C]/35 relative bg-[#F9F5EF]/65 p-7 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A84C]/40 bg-background/80 px-3 py-1 text-xs text-primary">
                <Sparkles className="size-3 text-[#C9A84C]" /> {active.region}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5 text-primary" /> {active.duration}
              </span>
            </div>

            <h3 className="mt-4 font-display text-3xl font-normal text-foreground sm:text-4xl">
              {active.name}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{active.vibe}</p>

            <div className="mt-5 rounded-2xl border border-[#C9A84C]/25 bg-background/75 p-4">
              <p className="text-xs uppercase tracking-widest text-primary">
                Olhar de curadoria da Luna
              </p>
              <ul className="mt-3 space-y-2 text-sm text-foreground/90">
                {active.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#C9A84C]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <TicketPerforation className="-mx-7 mt-7 sm:-mx-8" />
            <div className="flex flex-wrap items-center justify-between gap-4 pt-6">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Melhor janela
                </p>
                <p className="text-sm text-foreground">{active.season}</p>
              </div>
              <Button asChild className="min-h-11 rounded-2xl px-6">
                <Link
                  to="/chat"
                  search={{ destino: active.query }}
                  onClick={() =>
                    trackStep("landing_cta", { meta: { local: "globo_3d", destino: active.id } })
                  }
                >
                  Planejar este destino <ArrowRight className="ml-1.5 size-4" />
                </Link>
              </Button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
