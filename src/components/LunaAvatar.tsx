import { cn } from "@/lib/utils";
import { SKINS, type SkinId } from "@/lib/luna-skins";

/** Rosto da Luna em círculo (centralizado pelas coordenadas de rosto de cada skin). */
export function LunaAvatar({
  skin,
  size = 36,
  working = false,
  className,
}: {
  skin: SkinId;
  size?: number;
  working?: boolean;
  className?: string;
}) {
  const meta = SKINS[skin];
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-full border border-border bg-secondary",
        working && "ring-2 ring-primary/40 animate-pulse",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={meta.src}
        alt=""
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute left-1/2 top-1/2 h-auto w-[230%] max-w-none select-none"
        style={{ transform: `translate(-${meta.fx}%, -${meta.fy}%)` }}
      />
    </span>
  );
}

/** Retrato inteiro da Luna, para estados vazios e destaques. */
export function LunaPortrait({ skin, className }: { skin: SkinId; className?: string }) {
  return (
    <img
      src={SKINS[skin].src}
      alt={SKINS[skin].label}
      loading="lazy"
      decoding="async"
      className={cn("aspect-[3/4] w-40 rounded-3xl object-cover shadow-soft", className)}
    />
  );
}
