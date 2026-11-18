import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 py-8 text-center text-xs text-muted-foreground">
      <p className="font-display text-base text-foreground">Luna · concierge digital de viagens</p>
      <nav aria-label="Rodapé" className="mt-3 flex items-center justify-center gap-5">
        <Link to="/privacidade" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
          Privacidade
        </Link>
        <Link to="/termos" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
          Termos de uso
        </Link>
      </nav>
    </footer>
  );
}
