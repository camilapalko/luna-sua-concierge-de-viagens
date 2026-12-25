import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Link2, Loader2, MapPinOff, MessageCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { ItineraryView } from "@/components/ItineraryView";
import { parseItinerary } from "@/lib/itinerary";
import { buildWhatsAppShareUrl } from "@/lib/itinerary-ics";
import { getSharedTrip } from "@/lib/sharing.functions";
import { SITE_URL } from "@/lib/site";

export const Route = createFileRoute("/roteiro/$token")({
  head: () => ({
    meta: [
      { title: "Roteiro de viagem · Luna" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content: "Confira o roteiro de viagem completo, organizado pela Luna.",
      },
      { property: "og:title", content: "Roteiro de viagem · Luna" },
      {
        property: "og:description",
        content:
          "Itinerário dia a dia, hospedagem, restaurantes e checklist organizados pela Luna.",
      },
    ],
  }),
  component: SharedItineraryPage,
});

function SharedItineraryPage() {
  const { token } = Route.useParams();
  const fetchShared = useServerFn(getSharedTrip);
  const [copied, setCopied] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["shared-trip", token],
    queryFn: () => fetchShared({ data: { token } }),
    retry: false,
  });

  useEffect(() => {
    if (!data) return;
    const label = data.title || data.destination;
    document.title = `Roteiro: ${label} · Luna`;
  }, [data]);

  const publicUrl = `${SITE_URL}/roteiro/${token}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não consegui copiar o link automaticamente.");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        {isLoading && (
          <div className="flex justify-center py-24">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        )}

        {error && !isLoading && (
          <div className="card-luna mx-auto mt-16 max-w-md p-10 text-center">
            <MapPinOff className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-4 font-display text-xl font-normal">Roteiro não encontrado</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Esse link pode ter expirado ou o compartilhamento foi desativado.
            </p>
            <Button asChild className="mt-6 min-h-11 rounded-xl">
              <Link to="/">Conhecer a Luna</Link>
            </Button>
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-widest text-primary">
                  Roteiro compartilhado
                </p>
                <h1 className="font-display text-3xl font-normal">
                  {data.title || data.destination}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="secondary" size="sm" className="rounded-xl">
                  <a
                    href={buildWhatsAppShareUrl(data.title || data.destination, publicUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="mr-1.5 size-4" /> Enviar no WhatsApp
                  </a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => void handleCopy()}
                >
                  {copied ? (
                    <Check className="mr-1.5 size-4" />
                  ) : (
                    <Link2 className="mr-1.5 size-4" />
                  )}
                  {copied ? "Copiado" : "Copiar link"}
                </Button>
              </div>
            </div>

            <ItineraryView
              itinerary={parseItinerary(data.itineraryContent)}
              destination={data.destination}
              origin={data.origin}
              storageKey={`shared:${token}`}
            />

            <section className="card-luna flex flex-col items-center justify-between gap-4 p-6 text-center sm:flex-row sm:text-left">
              <div>
                <p className="font-display text-2xl font-normal">
                  Quer um roteiro sob medida para a sua próxima viagem?
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Conte para a Luna para onde quer ir e receba hospedagem, passeios, mapa e links
                  prontos para reservar.
                </p>
              </div>
              <Button asChild className="min-h-11 shrink-0 rounded-2xl px-6">
                <Link to="/chat">
                  <Sparkles className="mr-1.5 size-4" /> Planejar minha viagem
                </Link>
              </Button>
            </section>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
