import { cn } from "@/lib/utils";
import { SKINS, type SkinId } from "@/lib/luna-skins";

/** Rosto da Luna em círculo (recorte do retrato da skin). Decorativo. */
export function LunaAvatar({
  skin,
  size = 32,
  working = false,
  className,
}: {
  skin: SkinId;
  size?: number;
  working?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 overflow-hidden rounded-full border border-border bg-secondary",
        working && "animate-pulse",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={SKINS[skin].src}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full origin-[55%_22%] scale-[2] object-cover object-[52%_14%]"
      />
    </span>
  );
}

/** Retrato inteiro da Luna, para estados vazios e destaques. */
export function LunaPortrait({
  skin,
  className,
}: {
  skin: SkinId;
  className?: string;
}) {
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
