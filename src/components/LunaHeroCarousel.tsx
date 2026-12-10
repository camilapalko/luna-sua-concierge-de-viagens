import { useEffect, useState } from "react";
import { Plane } from "lucide-react";
import lunaPraia from "@/assets/luna/luna-praia.webp";
import lunaNeve from "@/assets/luna/luna-neve.webp";
import lunaMochileira from "@/assets/luna/luna-mochileira.webp";
import lunaLuxo from "@/assets/luna/luna-luxo.webp";
import lunaPet from "@/assets/luna/luna-pet.webp";
import lunaAeromoca from "@/assets/luna/luna-aeromoca.webp";
import lunaResort from "@/assets/luna/luna-resort.webp";

const SLIDES = [
  {
    src: lunaAeromoca,
    label: "Embarque",
    alt: "Luna como aeromoça, pronta para embarcar",
    text: "Vou te ajudar a planejar a viagem ideal. Conte sobre os seus desejos e organizamos cada etapa.",
  },
  {
    src: lunaPraia,
    label: "Praia",
    alt: "Luna relaxando em uma praia tropical",
    text: "Praia, sol e mar calmo? Monto um roteiro sob medida para o seu litoral dos sonhos.",
  },
  {
    src: lunaMochileira,
    label: "Aventura",
    alt: "Luna mochileira explorando a natureza com um mapa",
    text: "De trilha em trilha, organizo cada etapa da sua aventura, sem perder nenhum detalhe.",
  },
  {
    src: lunaLuxo,
    label: "Charme",
    alt: "Luna em um look de viagem de luxo",
    text: "Uma viagem especial? Sugiro hospedagens, passeios e experiências à altura do momento.",
  },
  {
    src: lunaPet,
    label: "Com pet",
    alt: "Luna em uma viagem com seu pet",
    text: "Viajando com seu pet? Considero tudo no roteiro para vocês aproveitarem juntos.",
  },
  {
    src: lunaNeve,
    label: "Inverno",
    alt: "Luna curtindo a neve em uma estação de esqui",
    text: "Partiu frio ou neve? Cuido do roteiro para você só se preocupar em curtir a paisagem.",
  },
  {
    src: lunaResort,
    label: "Descanso",
    alt: "Luna relaxando à beira da piscina em um resort",
    text: "Descanso total em um refúgio ou resort? Organizo tudo no seu ritmo.",
  },
];

const INTERVAL_MS = 5000;

export function LunaHeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pré-carrega os demais slides em segundo plano após a primeira pintura,
  // evitando tela vazia na primeira transição sem disputar banda com o LCP.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const slide of SLIDES.slice(1)) {
        const img = new Image();
        img.src = slide.src;
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  const current = (SLIDES[index] ?? SLIDES[0])!;

  return (
    <div
      role="region"
      aria-roledescription="carrossel"
      aria-label="Estilos de viagem com a Luna"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-3xl shadow-[var(--shadow-soft)] md:max-w-sm"
    >
      {SLIDES.map((slide, i) => (
        <img
          key={slide.src}
          src={slide.src}
          alt={i === index ? slide.alt : ""}
          aria-hidden={i !== index}
          width={760}
          height={1013}
          loading={i === 0 ? "eager" : "lazy"}
          fetchPriority={i === 0 ? "high" : "low"}
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${
            i === index ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
      ))}

      {/* Badge translúcido padrão Brand Book (creme + blur 14px) */}
      <div className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full border border-[#C9A84C]/35 bg-[#F9F5EF]/80 px-3.5 py-1.5 text-xs font-normal text-[#1A2240] shadow-sm backdrop-blur-[14px]">
        <Plane className="size-3.5 text-primary" />
        Roteiro sob medida
      </div>

      {/* Overlay com fala da Luna */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A2240]/90 via-[#1A2240]/55 to-transparent px-6 pb-4 pt-16">
        <p className="font-display text-xl font-normal text-white">Olá! Sou a Luna.</p>
        <p
          key={current.text}
          aria-live="polite"
          className="mt-1.5 max-w-sm text-sm leading-relaxed text-white/90 transition-opacity duration-500 motion-reduce:transition-none"
        >
          {current.text}
        </p>

        {/* Indicadores clicáveis com área de toque confortável */}
        <div
          className="mt-2 flex items-center gap-1"
          role="tablist"
          aria-label="Escolher estilo de viagem"
        >
          {SLIDES.map((slide, i) => {
            const active = i === index;
            return (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Slide ${i + 1} de ${SLIDES.length}: ${slide.label}`}
                onClick={() => setIndex(i)}
                className="group inline-flex min-h-9 min-w-6 items-center justify-center rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    active ? "w-6 bg-white" : "w-2 bg-white/55 group-hover:bg-white/80"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
