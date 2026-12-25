import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, CheckCircle2, Loader2, MapPin, Pencil, WifiOff, X } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TripChat } from "@/components/TripChat";
import { ItineraryView } from "@/components/ItineraryView";
import { ShareTripPanel } from "@/components/ShareTripPanel";
import { TripProfileDialog } from "@/components/TripProfileDialog";
import { LunaPortrait } from "@/components/LunaAvatar";
import { useLunaSkin } from "@/lib/luna-skins";
import { findLatestItinerary, isItineraryMessage, parseItinerary } from "@/lib/itinerary";
import { loadOfflineTrip, saveOfflineTrip } from "@/lib/offline-cache";
import {
  getTrip,
  renameTrip,
  updateTripStatus,
  saveItineraryEdit,
  type MessageRow,
} from "@/lib/trips.functions";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/minhas-viagens/$tripId")({
  head: () => ({
    meta: [
      { title: "Sua viagem · Luna" },
      {
        name: "description",
        content: "Continue a conversa com a Luna e veja o roteiro completo da sua viagem.",
      },
      { property: "og:title", content: "Sua viagem · Luna" },
      {
        property: "og:description",
        content: "Chat com a Luna e roteiro completo da sua viagem em um só lugar.",
      },
    ],
  }),
  component: TripPage,
});

function TripPage() {
  const { tripId } = Route.useParams();
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const fetchTrip = useServerFn(getTrip);
  const markFinished = useServerFn(updateTripStatus);
  const saveEdit = useServerFn(saveItineraryEdit);
  const saveTitle = useServerFn(renameTrip);
  const queryClient = useQueryClient();

  const [liveMessages, setLiveMessages] = useState<Array<Pick<MessageRow, "role" | "content">>>([]);
  const [activeTab, setActiveTab] = useState<"chat" | "viagem">("chat");
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);

  const initialTabSelected = useRef(false);
  const syncedStatus = useRef(false);

  useEffect(() => {
    function onOnline() {
      setIsOnline(true);
    }
    function onOffline() {
      setIsOnline(false);
    }
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const offlineSnapshot = useMemo(() => loadOfflineTrip(tripId), [tripId]);

  useEffect(() => {
    // Se estiver sem internet e houver cópia salva no aparelho, permite abrir o roteiro offline!
    if (!loading && !session && isOnline) {
      void navigate({
        to: "/auth",
        search: { redirect: `/minhas-viagens/${tripId}` },
        replace: true,
      });
    }
  }, [loading, session, isOnline, navigate, tripId]);

  const { data, isLoading, error } = useQuery({
    queryKey: ["trip", tripId, session?.user.id],
    queryFn: () => fetchTrip({ data: { tripId } }),
    enabled: Boolean(session) && isOnline,
  });

  useEffect(() => {
    if (data?.trip && data.messages) {
      saveOfflineTrip(data.trip, data.messages);
    }
  }, [data]);

  const activeData = data ?? (!isOnline || error ? (offlineSnapshot ?? undefined) : undefined);
  const usingOfflineCopy = !data && Boolean(activeData);

  const skin = useLunaSkin([activeData?.trip.destination, activeData?.trip.profile?.["interests"]]);

  const itinerary = useMemo(() => {
    const base = activeData?.messages ?? [];
    const extra = liveMessages.filter(
      (lm) => !base.some((m) => m.role === lm.role && m.content === lm.content),
    );
    const fromChat = findLatestItinerary([...base, ...extra]);
    if (fromChat) return fromChat;
    // Reserva: a cópia guardada na própria viagem, caso a mensagem não tenha sido gravada.
    const stored = activeData?.trip.itinerary_content;
    return stored && isItineraryMessage(stored) ? parseItinerary(stored) : null;
  }, [liveMessages, activeData]);

  useEffect(() => {
    if (initialTabSelected.current || !activeData) return;
    initialTabSelected.current = true;
    const hasSavedItinerary =
      activeData.trip.status === "finalizada" || Boolean(findLatestItinerary(activeData.messages));
    setActiveTab(hasSavedItinerary ? "viagem" : "chat");
  }, [activeData]);

  useEffect(() => {
    if (
      !isOnline ||
      !data?.trip ||
      !itinerary ||
      data.trip.status === "finalizada" ||
      syncedStatus.current
    ) {
      return;
    }
    syncedStatus.current = true;
    markFinished({
      data: { tripId: data.trip.id, status: "finalizada", itineraryContent: itinerary.raw },
    })
      .then(() => queryClient.invalidateQueries({ queryKey: ["trip", tripId] }))
      .catch(() => {
        syncedStatus.current = false;
      });
  }, [isOnline, itinerary, data, markFinished, queryClient, tripId]);

  async function handleRenameSubmit() {
    if (!activeData?.trip) return;
    const clean = titleDraft.replace(/[—–]/g, "·").trim();
    if (!clean) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    try {
      await saveTitle({ data: { tripId: activeData.trip.id, title: clean } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["trip", tripId] }),
        queryClient.invalidateQueries({ queryKey: ["trips"] }),
      ]);
      setEditingTitle(false);
      toast.success("Nome da viagem atualizado!");
    } catch {
      toast.error("Não consegui renomear a viagem agora.");
    } finally {
      setSavingTitle(false);
    }
  }

  if ((loading || isLoading) && !activeData) {
    return (
      <div className="min-h-screen bg-luna">
        <SiteHeader />
        <div className="flex justify-center py-24">
          {error ? (
            <p className="text-sm text-muted-foreground">
              Não consegui abrir essa viagem. Tente novamente.
            </p>
          ) : (
            <Loader2 className="size-6 animate-spin text-primary" />
          )}
        </div>
      </div>
    );
  }

  if (!activeData) {
    return (
      <div className="min-h-screen bg-luna">
        <SiteHeader />
        <div className="flex justify-center py-24">
          <p className="text-sm text-muted-foreground">
            Não consegui abrir essa viagem no momento.
          </p>
        </div>
      </div>
    );
  }

  const displayTitle = activeData.trip.title?.trim() || activeData.trip.destination;
  const showDestinationSubtitle =
    displayTitle.toLowerCase() !== activeData.trip.destination.trim().toLowerCase();

  return (
    <div className="flex min-h-screen flex-col bg-luna">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-8">
        {usingOfflineCopy && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#C9A84C]/40 bg-[#F9F5EF] px-4 py-2.5 text-xs text-[#1A2240]">
            <WifiOff className="size-3.5 shrink-0 text-primary" />
            <span>
              Modo offline ativo: exibindo a versão salva neste aparelho para você consultar seu
              roteiro mesmo sem sinal.
            </span>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
              <Link to="/minhas-viagens">
                <ArrowLeft className="mr-1 size-4" /> Minhas viagens
              </Link>
            </Button>

            {editingTitle ? (
              <div className="mt-1 flex max-w-md items-center gap-2">
                <Input
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  maxLength={120}
                  autoFocus
                  placeholder="Ex.: Férias na Itália"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleRenameSubmit();
                    if (e.key === "Escape") setEditingTitle(false);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  className="size-9 shrink-0 rounded-xl"
                  disabled={savingTitle}
                  onClick={() => void handleRenameSubmit()}
                  aria-label="Salvar novo nome"
                >
                  {savingTitle ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-9 shrink-0 rounded-xl"
                  disabled={savingTitle}
                  onClick={() => setEditingTitle(false)}
                  aria-label="Cancelar edição do nome"
                >
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-3xl font-normal">{displayTitle}</h1>
                {!usingOfflineCopy && (
                  <button
                    type="button"
                    aria-label="Renomear viagem"
                    onClick={() => {
                      setTitleDraft(displayTitle);
                      setEditingTitle(true);
                    }}
                    className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                )}
              </div>
            )}

            {showDestinationSubtitle && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="size-3.5 text-primary" />
                <span>{activeData.trip.destination}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <TripProfileDialog profile={activeData.trip.profile} />
            <Badge variant={activeData.trip.status === "finalizada" ? "default" : "secondary"}>
              {activeData.trip.status === "finalizada" ? "Finalizada" : "Planejando"}
            </Badge>
          </div>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(val) => setActiveTab(val === "viagem" ? "viagem" : "chat")}
          className="flex flex-1 flex-col"
        >
          <TabsList className="w-full max-w-xs">
            <TabsTrigger value="chat" className="flex-1">
              Chat
            </TabsTrigger>
            <TabsTrigger value="viagem" className="flex-1 gap-1.5">
              Viagem
              {itinerary && <CheckCircle2 className="size-3.5 text-primary" />}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="chat" className="mt-6 flex-1">
            <div className="card-luna flex h-[calc(100dvh-19rem)] min-h-[420px] flex-col overflow-hidden">
              <TripChat
                trip={activeData.trip}
                initialMessages={activeData.messages}
                onMessagesChange={setLiveMessages}
                onOpenItinerary={() => setActiveTab("viagem")}
              />
            </div>
          </TabsContent>

          <TabsContent value="viagem" className="mt-6">
            {itinerary ? (
              <div className="space-y-4">
                {!usingOfflineCopy && (
                  <div className="flex justify-end">
                    <ShareTripPanel
                      trip={activeData.trip}
                      onChange={() => queryClient.invalidateQueries({ queryKey: ["trip", tripId] })}
                    />
                  </div>
                )}
                <ItineraryView
                  itinerary={itinerary}
                  destination={activeData.trip.destination}
                  origin={activeData.trip.origin}
                  rawDates={activeData.trip.profile?.["dates"]}
                  storageKey={activeData.trip.id}
                  onEditDays={
                    usingOfflineCopy
                      ? undefined
                      : async (content) => {
                          await saveEdit({ data: { tripId: activeData.trip.id, content } });
                          await queryClient.invalidateQueries({ queryKey: ["trip", tripId] });
                        }
                  }
                />
              </div>
            ) : (
              <div className="card-luna flex flex-col items-center p-10 text-center">
                <LunaPortrait skin={skin} className="mb-5" />
                <p className="font-display text-2xl">Roteiro em construção</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  Continue a conversa na aba Chat. Assim que a Luna enviar o roteiro completo, ele
                  aparece aqui, formatado e organizado.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
