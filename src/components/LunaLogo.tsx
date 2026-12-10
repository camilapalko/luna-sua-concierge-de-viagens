import emblemaLuna from "@/assets/luna/emblema-luna.png";
import { cn } from "@/lib/utils";

export function LunaLogo({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-secondary/80 p-1.5",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <img
        src={emblemaLuna}
        alt=""
        width={size}
        height={size}
        decoding="async"
        className="size-full object-contain"
      />
    </span>
  );
}

export function LunaWordmark({ size = 36 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <LunaLogo size={size} />
      <span className="font-display text-2xl font-medium tracking-tight text-foreground">Luna</span>
    </span>
  );
}
