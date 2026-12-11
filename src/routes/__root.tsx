import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { TRAVELPAYOUTS_SCRIPT_SRC } from "@/lib/affiliates";
import { reportLovableError } from "../lib/lovable-error-reporting";

const SAFE_TP_SCRIPT = /^https:\/\/(emrld(tp)?\.(cc|ltd|com)|tp\.media)\//i.test(
  TRAVELPAYOUTS_SCRIPT_SRC,
)
  ? TRAVELPAYOUTS_SCRIPT_SRC
  : "";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-medium text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-medium text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-medium tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#4A819A" },
      { title: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        name: "description",
        content:
          "A Luna é sua concierge digital de viagens: conta seus desejos, recebe um roteiro personalizado com voos, hospedagem, passeios e restaurantes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Luna · viagens inteligentes, memórias inesquecíveis" },
      { name: "twitter:title", content: "Luna · viagens inteligentes, memórias inesquecíveis" },
      {
        property: "og:description",
        content:
          "A Luna é sua concierge digital de viagens: conta seus desejos, recebe um roteiro personalizado com voos, hospedagem, passeios e restaurantes.",
      },
      {
        name: "twitter:description",
        content:
          "A Luna é sua concierge digital de viagens: conta seus desejos, recebe um roteiro personalizado com voos, hospedagem, passeios e restaurantes.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7229ea5f-e2b8-457e-b12a-eaaecb91c6dd/id-preview-923d3fe3--a1a07b3c-4baa-43d5-87c5-dac13bddbe58.lovable.app-1785621497486.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/7229ea5f-e2b8-457e-b12a-eaaecb91c6dd/id-preview-923d3fe3--a1a07b3c-4baa-43d5-87c5-dac13bddbe58.lovable.app-1785621497486.png",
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

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
