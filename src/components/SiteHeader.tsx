import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { LunaWordmark } from "@/components/LunaLogo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

export function SiteHeader() {
  const { user } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/", replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
        <Link
          to="/"
          aria-label="Luna: voltar ao início"
          className="inline-flex min-h-11 items-center"
        >
          <LunaWordmark size={34} />
        </Link>

        {/* Telas médias/grandes: todos os botões visíveis lado a lado. */}
        <nav aria-label="Principal" className="hidden items-center gap-2 sm:flex">
          <Button asChild variant="ghost" className="min-h-11 rounded-xl">
            <Link to="/destinos">Destinos</Link>
          </Button>
          {user && (
            <>
              <Button asChild variant="ghost" className="min-h-11 rounded-xl">
                <Link to="/minhas-viagens">Minhas viagens</Link>
              </Button>
              <Button asChild variant="ghost" className="min-h-11 rounded-xl">
                <Link to="/perfil">Meu perfil</Link>
              </Button>
            </>
          )}
          {user ? (
            <Button
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => void signOut()}
            >
              Sair
            </Button>
          ) : (
            <Button asChild className="min-h-11 rounded-xl px-5">
              <Link to="/auth" search={{ redirect: pathname }}>
                Entrar
              </Link>
            </Button>
          )}
        </nav>

        {/* Celular: agrupa a conta em menu quando autenticada, ou destaca Entrar */}
        <div className="sm:hidden">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-xl"
                  aria-label="Abrir menu da conta"
                >
                  <Menu className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuItem asChild className="min-h-11">
                  <Link to="/destinos">Destinos</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-11">
                  <Link to="/minhas-viagens">Minhas viagens</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="min-h-11">
                  <Link to="/perfil">Meu perfil</Link>
                </DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onClick={() => void signOut()}>
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button asChild variant="ghost" className="min-h-11 rounded-xl px-3">
                <Link to="/destinos">Destinos</Link>
              </Button>
              <Button asChild className="min-h-11 rounded-xl px-4">
                <Link to="/auth" search={{ redirect: pathname }}>
                  Entrar
                </Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
