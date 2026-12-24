import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { ArrowLeft, Compass, RotateCcw } from "lucide-react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { LunaPortrait } from "@/components/LunaAvatar";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TRAVELPAYOUTS_SCRIPT_SRC } from "@/lib/affiliates";
import { SITE_URL } from "@/lib/site";
import { reportLovableError } from "../lib/lovable-error-reporting";

const SAFE_TP_SCRIPT = /^https:\/\/(emrld(tp)?\.(cc|ltd|com)|tp\.media)\//i.test(
  TRAVELPAYOUTS_SCRIPT_SRC,
)
  ? TRAVELPAYOUTS_SCRIPT_SRC
  : "";

const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-16">
        <div className="card-luna w-full border-[#C9A84C]/35 p-10 text-center">
          <div className="mb-5 flex justify-center">
            <LunaPortrait skin="mochileira" />
          </div>
          <p className="text-xs uppercase tracking-widest text-primary">Rota fora do mapa · 404</p>
          <h1 className="mt-2 font-display text-3xl font-normal text-foreground">
            Essa página não foi encontrada
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Parece que esse endereço mudou de caminho, mas a Luna pode te levar de volta ao início
            ou começar um novo roteiro agora.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button asChild className="min-h-11 rounded-2xl px-6">
              <Link to="/">
                <ArrowLeft className="mr-1.5 size-4" /> Voltar ao início
              </Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 rounded-2xl px-5">
              <Link to="/destinos">
                <Compass className="mr-1.5 size-4" /> Ver guias de destinos
              </Link>
            </Button>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-16">
        <div className="card-luna w-full border-[#C9A84C]/35 p-10 text-center">
          <div className="mb-5 flex justify-center">
            <LunaPortrait skin="aeromoca" />
          </div>
          <p className="text-xs uppercase tracking-widest text-primary">Pequena turbulência</p>
          <h1 className="mt-2 font-display text-3xl font-normal text-foreground">
            Não consegui abrir esta página agora
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Tivemos um contratempo momentâneo ao carregar as informações. Tente recarregar ou volte
            para a página inicial.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              className="min-h-11 rounded-2xl px-6"
              onClick={() => {
                void router.invalidate();
                reset();
              }}
            >
              <RotateCcw className="mr-1.5 size-4" /> Tentar novamente
            </Button>
            <Button asChild variant="outline" className="min-h-11 rounded-2xl px-5">
              <a href="/">Voltar ao início</a>
            </Button>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#4A819A" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { title: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        name: "description",
        content:
          "A Luna é sua concierge digital de viagens: conte seus desejos e receba um roteiro personalizado com voos, hospedagem, passeios e restaurantes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Luna · viagens inteligentes, memórias inesquecíveis" },
      { name: "twitter:title", content: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        property: "og:description",
        content:
          "Conte seus desejos e receba um roteiro sob medida com itinerário dia a dia, mapa, agenda, checklist e links diretos de reserva.",
      },
      {
        name: "twitter:description",
        content:
          "Conte seus desejos e receba um roteiro sob medida com itinerário dia a dia, mapa, agenda, checklist e links diretos de reserva.",
      },
      {
        property: "og:image",
        content: OG_IMAGE_URL,
      },
      {
        property: "og:image:width",
        content: "1200",
      },
      {
        property: "og:image:height",
        content: "630",
      },
      {
        name: "twitter:image",
        content: OG_IMAGE_URL,
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Plus+Jakarta+Sans:wght@300;400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
        <meta
          name="impact-site-verification"
          content="6670479c-b77f-47d7-a064-34743710c941"
          {...({ value: "6670479c-b77f-47d7-a064-34743710c941" } as Record<string, string>)}
        />
        <meta name="mitgo-verification" content="e3a338d6-930c-404b-b775-e0986239a0fe" />
        {SAFE_TP_SCRIPT ? <script async src={SAFE_TP_SCRIPT} /> : null}
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Registra o Service Worker Network-First para habilitar instalação PWA e
  // abertura offline dos roteiros salvos durante a viagem.
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (import.meta.env.DEV) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
