import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link2, Loader2, Check, X, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { enableSharing, disableSharing } from "@/lib/sharing.functions";
import { buildWhatsAppShareUrl } from "@/lib/itinerary-ics";
import { SITE_URL } from "@/lib/site";
import type { TripRow } from "@/lib/trips.functions";

// Painel de compartilhamento: gera um link público que mostra SÓ o roteiro
// final (a mesma visão da aba "Viagem"), nunca a conversa com a Luna. O link
// usa um token aleatório e só funciona enquanto o compartilhamento estiver
// ativado. Desativar invalida o link na hora.
export function ShareTripPanel({
  trip,
  onChange,
}: {
  trip: Pick<TripRow, "id" | "share_token" | "share_enabled"> & { destination?: string };
  onChange?: () => void;
}) {
  const doEnable = useServerFn(enableSharing);
  const doDisable = useServerFn(disableSharing);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const destinationLabel = trip.destination ?? "sua viagem";
  const shareUrl =
    trip.share_enabled && trip.share_token ? `${SITE_URL}/roteiro/${trip.share_token}` : null;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link do roteiro copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não consegui copiar automaticamente. Copie o link exibido.");
    }
  }

  async function handleEnable(openWhatsApp = false) {
    setBusy(true);
    try {
      const { token } = await doEnable({ data: { tripId: trip.id } });
      const url = `${SITE_URL}/roteiro/${token}`;
      onChange?.();
      if (openWhatsApp) {
        window.open(buildWhatsAppShareUrl(destinationLabel, url), "_blank", "noopener,noreferrer");
        toast.success("Link público ativado e pronto para enviar no WhatsApp!");
      } else {
        await copyLink(url);
      }
    } catch (error) {
      console.error("enableSharing:", error);
      toast.error(
        "Não consegui gerar o link. Confira se o roteiro já está pronto e tente de novo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleNativeShare(url: string) {
    try {
      await navigator.share({
        title: `Roteiro: ${destinationLabel} · Luna`,
        text: `Confira o roteiro de viagem para ${destinationLabel} organizado pela Luna:`,
        url,
      });
    } catch {
      // cancelamento pelo usuário não precisa de alerta
    }
  }

  async function handleDisable() {
    setBusy(true);
    try {
      await doDisable({ data: { tripId: trip.id } });
      onChange?.();
      toast.success("Compartilhamento desativado.");
    } catch (error) {
      console.error("disableSharing:", error);
      toast.error("Não consegui desativar o link agora. Tente de novo em instantes.");
    } finally {
      setBusy(false);
    }
  }

  if (!shareUrl) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          className="rounded-xl"
          disabled={busy}
          onClick={() => void handleEnable(true)}
        >
          {busy ? (
            <Loader2 className="mr-1.5 size-4 animate-spin" />
          ) : (
            <MessageCircle className="mr-1.5 size-4" />
          )}
          Enviar no WhatsApp
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl"
          disabled={busy}
          onClick={() => void handleEnable(false)}
        >
          {busy ? (
            <Loader2 className="mr-1.5 size-4 animate-spin" />
          ) : (
            <Link2 className="mr-1.5 size-4" />
          )}
          Compartilhar por link
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input readOnly value={shareUrl} className="h-9 max-w-xs rounded-xl text-xs" />
      <Button asChild variant="secondary" size="sm" className="rounded-xl">
        <a
          href={buildWhatsAppShareUrl(destinationLabel, shareUrl)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle className="mr-1.5 size-4" /> WhatsApp
        </a>
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="rounded-xl"
        onClick={() => void copyLink(shareUrl)}
      >
        {copied ? <Check className="mr-1.5 size-4" /> : <Link2 className="mr-1.5 size-4" />}
        {copied ? "Copiado" : "Copiar link"}
      </Button>
      {canNativeShare && (
        <Button
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={() => void handleNativeShare(shareUrl)}
        >
          <Share2 className="mr-1.5 size-4" /> Compartilhar
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="rounded-xl text-muted-foreground"
        disabled={busy}
        onClick={() => void handleDisable()}
      >
        <X className="mr-1.5 size-4" /> Desativar
      </Button>
    </div>
  );
}
