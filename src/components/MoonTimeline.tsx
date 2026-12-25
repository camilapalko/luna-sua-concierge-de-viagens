import { useEffect, useRef, useState } from "react";

type Step = { day: string; title: string; summary: string };

/** Lua em fase: 0 = nova, 1 = cheia. */
function MoonPhase({ fraction, size = 22 }: { fraction: number; size?: number }) {
  const r = 10;
  const f = Math.min(1, Math.max(0, fraction));
  const lit = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${Math.abs(1 - 2 * f) * r} ${r} 0 0 ${f < 0.5 ? 0 : 1} 0 ${-r}Z`;
  return (
    <svg width={size} height={size} viewBox="-11 -11 22 22" aria-hidden="true">
      <circle r={r} fill="#E6E6FA" stroke="#C9A84C" strokeWidth="1" />
      <path d={lit} fill="#C9A84C" />
    </svg>
  );
}

/** Linha do tempo do guia: a linha se desenha com a rolagem e a lua vai enchendo. */
export function MoonTimeline({ steps }: { steps: Step[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const anchor = window.innerHeight * 0.6;
      setProgress(Math.min(1, Math.max(0, (anchor - rect.top) / Math.max(1, rect.height))));
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <ol ref={ref} className="relative mt-6 space-y-7 pl-9">
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-[10px] top-0 border-l border-dashed border-[#C9A84C]/45"
      />
      <span
        aria-hidden="true"
        className="absolute left-[10px] top-0 w-px bg-[#C9A84C]"
        style={{ height: `${progress * 100}%` }}
      />
      <span
        aria-hidden="true"
        className="absolute left-0 rounded-full bg-card"
        style={{ top: `calc(${progress * 100}% - 11px)` }}
      >
        <MoonPhase fraction={0.12 + progress * 0.88} />
      </span>
      {steps.map((step) => (
        <li key={step.day}>
          <p className="text-xs uppercase tracking-widest text-primary">{step.day}</p>
          <h3 className="mt-0.5 font-display text-2xl font-normal">{step.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.summary}</p>
        </li>
      ))}
    </ol>
  );
}
