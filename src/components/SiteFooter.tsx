import { Link } from "@tanstack/react-router";
import { LunaLogo } from "@/components/LunaLogo";
import { CONTACT_EMAIL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 py-8 text-center text-xs text-muted-foreground">
      <div className="flex items-center justify-center gap-2.5">
        <LunaLogo size={32} />
        <p className="font-display text-base text-foreground">
          Viagens inteligentes, memórias inesquecíveis
        </p>
      </div>
      <nav aria-label="Rodapé" className="mt-2 flex flex-wrap items-center justify-center gap-5">
        <Link
          to="/destinos"
          className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
        >
          Guias de destinos
        </Link>
        <Link
          to="/privacidade"
          className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
        >
          Privacidade
        </Link>
        <Link
          to="/termos"
          className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
        >
          Termos de uso
        </Link>
        {CONTACT_EMAIL && (
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline"
          >
            Contato
          </a>
        )}
      </nav>
    </footer>
  );
}
