import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Compass, MapPin, Plane, Sparkles } from "lucide-react";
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
    topBadge: "Roteiro sob medida",
    floatingTag: "Lisboa + Porto · 7 dias",
    floatingSub: "Voos, hotéis e mapa prontos",
    alt: "Luna como aeromoça, pronta para embarcar",
    text: "Vou te ajudar a planejar a viagem ideal. Conte sobre os seus desejos e organizamos cada etapa.",
  },
  {
    src: lunaPraia,
    label: "Praia",
    topBadge: "Milagres · Alagoas",
    floatingTag: "Pousada pé na areia",
    floatingSub: "Jangada e piscinas naturais",
    alt: "Luna relaxando em uma praia tropical",
    text: "Praia, sol e mar calmo? Monto um roteiro sob medida para o seu litoral dos sonhos.",
  },
  {
    src: lunaMochileira,
    label: "Aventura",
    topBadge: "Patagônia · Trilhas",
    floatingTag: "Rota entre parques",
    floatingSub: "Logística dia a dia sem estresse",
    alt: "Luna mochileira explorando a natureza com um mapa",
    text: "De trilha em trilha, organizo cada etapa da sua aventura, sem perder nenhum detalhe.",
  },
  {
    src: lunaLuxo,
    label: "Charme",
    topBadge: "Costa Amalfitana",
    floatingTag: "Ferry + Hotel boutique",
    floatingSub: "Restaurantes com vista para o mar",
    alt: "Luna em um look de viagem de luxo",
    text: "Uma viagem especial? Sugiro hospedagens, passeios e experiências à altura do momento.",
  },
  {
    src: lunaPet,
    label: "Com pet",
    topBadge: "Mantiqueira · Serra",
    floatingTag: "Chalé que recebe pets",
    floatingSub: "Paradas e cafés acolhedores",
    alt: "Luna em uma viagem com seu pet",
    text: "Viajando com seu pet? Considero tudo no roteiro para vocês aproveitarem juntos.",
  },
  {
    src: lunaNeve,
    label: "Inverno",
    topBadge: "Bariloche · Neve",
    floatingTag: "Estações e gastronomia",
    floatingSub: "Roupas térmicas no checklist",
    alt: "Luna curtindo a neve em uma estação de esqui",
    text: "Partiu frio ou neve? Cuido do roteiro para você só se preocupar em curtir a paisagem.",
  },
  {
    src: lunaResort,
    label: "Descanso",
    topBadge: "Trancoso · Bahia",
    floatingTag: "Descanso no seu ritmo",
    floatingSub: "1 a 2 experiências leves por dia",
    alt: "Luna relaxando à beira da piscina em um resort",
    text: "Descanso total em um refúgio ou resort? Organizo tudo no seu ritmo.",
  },
];

const INTERVAL_MS = 5000;

export function LunaHeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const floatCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pré-carrega os demais slides em segundo plano após a primeira pintura.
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

  // Inclinação 3D suave estilo Spline com interpolação física via GSAP quickTo
  useEffect(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    const glow = glowRef.current;
    const floatCard = floatCardRef.current;
    if (!stage || !card || reducedMotion) return;

    const rotX = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3.out" });
    const rotY = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3.out" });
    const floatX = floatCard
      ? gsap.quickTo(floatCard, "x", { duration: 0.6, ease: "power3.out" })
      : null;
    const floatY = floatCard
      ? gsap.quickTo(floatCard, "y", { duration: 0.6, ease: "power3.out" })
      : null;
    const glowX = glow ? gsap.quickTo(glow, "x", { duration: 0.8, ease: "power2.out" }) : null;
    const glowY = glow ? gsap.quickTo(glow, "y", { duration: 0.8, ease: "power2.out" }) : null;

    function handleMove(e: PointerEvent) {
      if (e.pointerType === "touch" || !stage) return;
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      rotY(nx * 11);
      rotX(-ny * 9);
      floatX?.(nx * 16);
      floatY?.(ny * 12);
      glowX?.(nx * 24);
      glowY?.(ny * 20);
    }

    function handleLeave() {
      rotX(0);
      rotY(0);
      floatX?.(0);
      floatY?.(0);
      glowX?.(0);
      glowY?.(0);
    }

    stage.addEventListener("pointermove", handleMove);
    stage.addEventListener("pointerleave", handleLeave);
    return () => {
      stage.removeEventListener("pointermove", handleMove);
      stage.removeEventListener("pointerleave", handleLeave);
    };
  }, [reducedMotion]);

  const current = (SLIDES[index] ?? SLIDES[0])!;

  return (
    <div
      ref={stageRef}
      className="relative mx-auto w-full max-w-xs py-3 [perspective:1100px] md:max-w-sm"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Halo volumétrico suave atrás da cena 3D */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="luna-aurora-orb pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-tr from-[#4A819A]/25 via-[#E6E6FA]/75 to-[#C9A84C]/30 blur-2xl"
      />

      <div
        ref={cardRef}
        role="region"
        aria-roledescription="carrossel"
        aria-label="Estilos de viagem com a Luna"
        className="relative aspect-[3/4] w-full rounded-3xl shadow-[0_24px_60px_-15px_rgba(26,34,64,0.26)] [transform-style:preserve-3d]"
      >
        <div className="relative h-full w-full overflow-hidden rounded-3xl border border-[#C9A84C]/35 bg-card">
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
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out motion-reduce:transition-none ${
                i === index ? "scale-100 opacity-100" : "pointer-events-none scale-[1.03] opacity-0"
              }`}
            />
          ))}

          {/* Badge translúcido padrão Brand Book (creme rgba(249,245,239,0.52+) + blur 14px) */}
          <div className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full border border-[#C9A84C]/40 bg-[#F9F5EF]/75 px-3.5 py-1.5 text-xs font-normal text-[#1A2240] shadow-sm backdrop-blur-[14px]">
            <Plane className="size-3.5 text-primary" />
            <span>{current.topBadge}</span>
          </div>

          {/* Overlay com fala da Luna */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A2240]/92 via-[#1A2240]/58 to-transparent px-6 pb-4 pt-20">
            <p className="font-display text-xl font-normal text-[#F9F5EF]">Olá! Sou a Luna.</p>
            <p
              key={current.text}
              aria-live="polite"
              className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#F9F5EF]/90 transition-opacity duration-500 motion-reduce:transition-none"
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
                        active ? "w-6 bg-[#C9A84C]" : "w-2 bg-white/55 group-hover:bg-white/85"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Camada espacial 3D flutuante à frente da cena (efeito Spline) */}
        <div
          ref={floatCardRef}
          aria-hidden="true"
          className="luna-float pointer-events-none absolute -left-3 top-14 hidden rounded-2xl border border-[#C9A84C]/45 bg-[#F9F5EF]/82 px-3.5 py-2.5 text-[#1A2240] shadow-[0_14px_32px_-8px_rgba(26,34,64,0.22)] backdrop-blur-[14px] sm:block md:-left-8"
        >
          <div className="flex items-center gap-2">
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#4A819A]/15 text-[#4A819A]">
              <MapPin className="size-3.5" />
            </span>
            <div>
              <p className="text-xs text-[#1A2240]">{current.floatingTag}</p>
              <p className="text-[11px] text-[#1A2240]/70">{current.floatingSub}</p>
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="luna-float-delayed pointer-events-none absolute -right-2 bottom-36 hidden items-center gap-1.5 rounded-full border border-[#C9A84C]/45 bg-[#F9F5EF]/82 px-3 py-1.5 text-[11px] text-[#1A2240] shadow-md backdrop-blur-[14px] sm:inline-flex md:-right-6"
        >
          <Sparkles className="size-3 text-[#C9A84C]" />
          <span>Curadoria inteligente</span>
          <Compass className="ml-0.5 size-3 text-[#4A819A]" />
        </div>
      </div>
    </div>
  );
}
