import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { LUNA_SYSTEM_PROMPT, buildContextPrompt } from "@/lib/luna-prompt";
import {
  isItineraryMessage,
  ITINERARY_MARKER,
  hasRequiredItinerarySections,
  stripForToursOnly,
} from "@/lib/itinerary";
import { ensurePhotoMarkers } from "@/lib/photo-markers";
import { newPhotosWithin, resolvePlacePhotos } from "@/lib/places.server";
import { researchDestination, researchPlaces } from "@/lib/research.server";
import { checkRateLimit } from "@/lib/rate-limit.server";
import type { Database } from "@/integrations/supabase/types";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/ai-config";

type Body = { tripId?: string; message?: string };

const MAX_MESSAGE_CHARS = 4000;
const MAX_HISTORY_WINDOW = 24;
const GENERIC_ERROR =
  'Tive um contratempo e não consegui responder agora. Toque em "Tentar novamente" em instantes.';
const SLOW_ERROR =
  'Este pedido está demorando mais que o normal. O que você escreveu está salvo: toque em "Tentar novamente".';
const SAVE_ERROR = "Não consegui guardar sua mensagem. Confira a conexão e tente de novo.";
// Um roteiro longo leva até cerca de 1 minuto; acima disso, avisamos em vez de esperar.
const AI_CALL_TIMEOUT_MS = 100_000;
// Teto de mensagens por pessoa em 24h, para uma conta só não gastar a cota da IA.
const MAX_DAILY_MESSAGES = 80;
// O plano grátis da Cloudflare corta o pedido em 50 chamadas externas. Reservamos
// as fixas (sessão, leituras, gravações, pesquisa e folga) e o resto vai para fotos.
const MAX_EXTERNAL_CALLS = 50;
const RESERVED_CALLS = 16;
const MAX_NEW_PHOTOS = 6;

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
        if (!token) return json({ error: "Faça login para conversar com a Luna." }, 401);

        const supabaseUrl =
          process.env["SUPABASE_URL"] ||
          process.env["VITE_SUPABASE_URL"] ||
          (import.meta.env["VITE_SUPABASE_URL"] as string | undefined);
        const supabaseKey =
          process.env["SUPABASE_PUBLISHABLE_KEY"] ||
          process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
          (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined);
        const aiKey = process.env["GEMINI_API_KEY"];
        if (!supabaseUrl || !supabaseKey) return json({ error: GENERIC_ERROR }, 500);
        if (!aiKey) return json({ error: GENERIC_ERROR }, 500);

        const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              headers.delete("Authorization");
              headers.set("apikey", supabaseKey);
              headers.set("Authorization", `Bearer ${token}`);
              return fetch(input, { ...init, headers });
            },
          },
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
        });

        const { data: claims } = await supabase.auth.getClaims(token);
        const userId = claims?.claims?.sub;
        if (!userId) return json({ error: "Sessão inválida." }, 401);

        if (!checkRateLimit(`chat:${userId}`, 20, 60_000)) {
          return json({ error: "Muitas mensagens em pouco tempo. Aguarde um instante." }, 429);
        }

        // Tempo de cada etapa, para o registro do servidor mostrar onde a espera acontece.
        const startedAt = Date.now();
        let lastMark = startedAt;
        const timings: Record<string, number> = {};
        const mark = (step: string) => {
          const now = Date.now();
          timings[step] = now - lastMark;
          lastMark = now;
        };

        const body = (await request.json().catch(() => ({}))) as Body;
        if (!body.tripId) return json({ error: "Viagem não informada." }, 400);
        if (typeof body.message === "string" && body.message.length > MAX_MESSAGE_CHARS) {
          return json(
            { error: `Mensagem muito longa (máximo ${MAX_MESSAGE_CHARS} caracteres).` },
            400,
          );
        }

        const { data: trip, error: tripError } = await supabase
          .from("trips")
          .select("id, destination, origin, profile")
          .eq("id", body.tripId)
          .maybeSingle();
        if (tripError || !trip) return json({ error: "Viagem não encontrada." }, 404);

        // A RLS só devolve as mensagens da própria pessoa.
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count: sentToday } = await supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("role", "user")
          .gte("created_at", since);
        if ((sentToday ?? 0) >= MAX_DAILY_MESSAGES) {
          return json(
            {
              error:
                "Você chegou ao limite de mensagens de hoje. Sua viagem está salva: volte amanhã para continuar.",
            },
            429,
          );
        }

        if (body.message?.trim()) {
          const text = body.message.trim();
          // "Tentar novamente" reenvia o mesmo texto, que já foi salvo na tentativa
          // que falhou. Se a última mensagem da viagem é exatamente essa fala do
          // usuário, não grava de novo (evita duplicar o histórico e o prompt).
          const { data: last } = await supabase
            .from("messages")
            .select("role, content")
            .eq("trip_id", trip.id)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(1)
            .maybeSingle();
          const isRetry = last?.role === "user" && last.content === text;
          if (!isRetry) {
            const { error } = await supabase
              .from("messages")
              .insert({ trip_id: trip.id, role: "user", content: text });
            if (error) {
              console.error("chat: falha ao gravar mensagem", error.message);
              return json({ error: SAVE_ERROR }, 500);
            }
          }
        }

        const { data: history, error: historyError } = await supabase
          .from("messages")
          .select("role, content")
          .eq("trip_id", trip.id)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true });
        if (historyError) return json({ error: GENERIC_ERROR }, 500);

        // Pesquisa na web uma unica vez por viagem (assim que houver cidades
        // especificas definidas, sem queimar a busca num continente amplo como "Europa").
        let profile = (trip.profile ?? {}) as unknown as Record<string, unknown>;
        // A pesquisa na web leva até ~15s e só serve para fechar o roteiro (preços,
        // avisos, fechamentos). Por isso fica fora das primeiras respostas do
        // planejamento e roda quando há intenção clara de roteiro ou a conversa avançou.
        const wantsFinal =
          /roteiro|montar|monte|escolhi estas atra|pode seguir|fechado|confirm|finaliz|surpreend/i.test(
            body.message ?? "",
          ) || (history?.length ?? 0) >= 8;
        if (profile["__research"] === undefined && wantsFinal) {
          const places = researchPlaces(profile, trip.destination, body.message);
          if (places.length > 0) {
            mark("preparo");
            const month = String(profile["travel_month"] ?? "");
            const when =
              month && month !== "Ainda não sei"
                ? `${month} (${String(profile["trip_duration"] ?? "duração a definir")})`
                : String(profile["dates"] ?? profile["trip_duration"] ?? "");
            const origin = String(profile["origin"] ?? trip.origin ?? "");
            const budget = String(profile["budget_per_person"] ?? profile["budget"] ?? "");
            const serviceType = String(profile["service_type"] ?? "");
            const research = await researchDestination(aiKey, places, {
              origin,
              when,
              budget,
              serviceType,
            });
            mark("pesquisa");
            profile = { ...profile, __research: research ?? "" };
            await supabase
              .from("trips")
              .update({ profile: profile as never })
              .eq("id", trip.id);
          }
        }
        const contextProfile = { ...profile };
        if (!contextProfile["__research"]) delete contextProfile["__research"];

        const allHistory = (history ?? []).map((m) => ({ role: m.role, content: m.content }));
        const windowedHistory =
          allHistory.length <= MAX_HISTORY_WINDOW + 1
            ? allHistory
            : [allHistory[0]!, ...allHistory.slice(-MAX_HISTORY_WINDOW)];

        const messages = [
          { role: "system", content: LUNA_SYSTEM_PROMPT },
          {
            role: "system",
            content: buildContextPrompt(contextProfile),
          },
          ...windowedHistory,
        ];

        // Importante: chamamos a Gemini SEM streaming (stream: false) e
        // esperamos a resposta completa antes de fazer qualquer outra coisa.
        // Isso é proposital: em ambientes serverless/edge (como o Cloudflare
        // Workers, usado aqui), não há garantia de que um "trabalho em
        // segundo plano" (uma promise não aguardada) continue rodando depois
        // que a conexão original termina ou o cliente se desconecta. Ao
        // esperar a resposta inteira e SÓ DEPOIS gravar no banco e responder
        // ao cliente, garantimos que a mensagem nunca é perdida, não importa
        // o que aconteça com a conexão do usuário.
        //
        // 65.536 tokens de saída é o teto FIXO do modelo gemini-3.6-flash —
        // não dá pra configurar um valor maior. Para roteiros muito longos
        // (ex: 15 dias, 6 pessoas) essa resposta pode cortar no meio. Quando
        // isso acontece (finish_reason indicando corte por limite de
        // tokens), fazemos automaticamente uma ou mais chamadas extras
        // pedindo pra Gemini continuar exatamente de onde parou, e juntamos
        // tudo antes de salvar/responder — o usuário nunca vê o corte.
        type AiMessage = { role: string; content: string };

        let aiCalls = 0;
        async function callGemini(conversation: AiMessage[]) {
          aiCalls += 1;
          return fetch(GEMINI_CHAT_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${aiKey}`,
            },
            body: JSON.stringify({
              model: GEMINI_MODEL,
              messages: conversation,
              stream: false,
              max_tokens: 65536,
              reasoning_effort: "low",
            }),
            signal: AbortSignal.timeout(AI_CALL_TIMEOUT_MS),
          }).catch((error: unknown) => {
            // 408 fica fora da nova tentativa automática: já esperamos demais.
            console.error("Gemini não respondeu a tempo:", error);
            return new Response("", { status: 408 });
          });
        }

        // A API da Gemini às vezes falha de forma transitória (5xx, "high
        // demand"/UNAVAILABLE, sobrecarga momentânea) mesmo com tudo certo do
        // nosso lado. Uma única tentativa extra não é suficiente nos picos de
        // demanda — por isso tentamos até 4 vezes no total (1 tentativa
        // original + 3 retries) com espera crescente entre elas (1s, 2.5s,
        // 5s), sempre que o erro for 5xx. Isso dá até ~8.5s de folga pro
        // pico de demanda passar antes de desistir e mostrar erro pro
        // usuário. Cada tentativa que falhar é registrada no log do servidor
        // (console.error) com status e trecho da resposta, pra dar pra
        // diagnosticar sem expor esse detalhe técnico cru pro usuário.
        async function callGeminiWithRetry(conversation: AiMessage[]) {
          const retryDelaysMs = [1000, 2500, 5000];
          let res = await callGemini(conversation);
          let attempt = 0;
          while ((res.status === 429 || res.status >= 500) && attempt < retryDelaysMs.length) {
            const bodyText = await res
              .clone()
              .text()
              .catch(() => "");
            console.error(
              `Gemini API retry ${attempt + 1}/${retryDelaysMs.length} após HTTP ${res.status}: ${bodyText.slice(0, 300)}`,
            );
            await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
            res = await callGemini(conversation);
            attempt += 1;
          }
          return res;
        }

        const MAX_CONTINUATIONS = 3;
        const CONTINUE_INSTRUCTION =
          "Continue a resposta anterior EXATAMENTE de onde ela parou. Não repita nada do que já foi escrito, não reinicie o texto nem adicione saudações — apenas continue a partir da última palavra ou frase incompleta.";

        mark("antes_da_ia");
        let conversation: AiMessage[] = [...messages];
        let full = "";
        let finishReason = "desconhecido";
        let round = 0;

        while (round <= MAX_CONTINUATIONS) {
          const aiRes = await callGeminiWithRetry(conversation);

          if (aiRes.status === 429) {
            if (full.trim()) break;
            return json({ error: "Muitas mensagens em pouco tempo. Aguarde um instante." }, 429);
          }
          if (aiRes.status === 401 || aiRes.status === 403) {
            if (full.trim()) break;
            return json({ error: GENERIC_ERROR }, 500);
          }
          if (!aiRes.ok) {
            if (full.trim()) break;
            const bodyText = await aiRes.text().catch(() => "");
            const snippet = bodyText.slice(0, 300);
            console.error(
              `Gemini API falhou após todas as tentativas (HTTP ${aiRes.status}): ${snippet}`,
            );
            // Tempo esgotado: a tela tenta de novo sozinha uma vez, em um pedido novo.
            if (aiRes.status === 408) {
              mark("ia");
              console.log("chat tempos", JSON.stringify({ ...timings, esgotou: true }));
              return json({ error: SLOW_ERROR, timedOut: true }, 504);
            }
            const friendlyMessage =
              aiRes.status >= 500
                ? 'A Luna está recebendo muitas mensagens ao mesmo tempo agora. Aguarde um instante e toque em "Tentar novamente".'
                : GENERIC_ERROR;
            return json({ error: friendlyMessage }, 500);
          }

          const data = (await aiRes.json()) as {
            choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
          };
          const choice = data.choices?.[0];
          const chunk = choice?.message?.content ?? "";
          finishReason = choice?.finish_reason ?? "desconhecido";

          full += chunk;

          const normalizedReason = finishReason.toLowerCase().replace(/_/g, "");
          const isLengthCut = normalizedReason === "length" || normalizedReason === "maxtokens";

          if (!isLengthCut || round === MAX_CONTINUATIONS) break;

          // Próxima rodada: acrescenta o que já foi gerado como resposta do
          // assistente e pede pra continuar. Essas mensagens intermediárias
          // NÃO são salvas no banco — só o texto final concatenado vira uma
          // única mensagem no histórico da viagem.
          conversation = [
            ...conversation,
            { role: "assistant", content: chunk },
            { role: "user", content: CONTINUE_INSTRUCTION },
          ];
          round += 1;
        }

        mark("ia");
        if (!full.trim()) {
          return json({ error: GENERIC_ERROR }, 500);
        }

        // Rede de segurança: às vezes a Gemini ignora o formato oficial e fecha
        // a viagem com um resumo em texto livre. Sem o cabeçalho
        // "# 🌟 SEU ROTEIRO COMPLETO" a viagem fica presa em "Planejando" pra
        // sempre e fotos/mapa nunca são gerados. Quando a resposta claramente
        // PARECE um roteiro final mas não está no formato, pedimos silenciosamente
        // pra Gemini reescrever a MESMA informação no formato correto. O usuário
        // nunca vê a versão malformada — mesmo espírito das continuações por
        // corte de token acima.
        function looksLikeItineraryAttempt(text: string): boolean {
          const dayMatches = text.match(/(^|\n)\s*(#{1,4}\s*)?(\*\*)?\s*Dia\s+\d+/gi) ?? [];
          if (dayMatches.length >= 2) return true;
          const moneyCount = (text.match(/R\$\s?\d/g) ?? []).length;
          const mentionsTrip = /roteiro|viagem|itiner[áa]rio/i.test(text);
          if (mentionsTrip && moneyCount >= 3) return true;
          const hasClosingWords =
            /roteiro (completo|final|pronto)|tudo pronto|resumo (da|final)|plano (final|da viagem)|ficha (final|da viagem)/i.test(
              text,
            );
          if (hasClosingWords && text.length > 1500) return true;
          return false;
        }

        // O safety-net dispara em DOIS casos: (1) o marcador está ausente mas
        // o texto parece tentativa de fechamento, OU (2) o marcador está
        // presente mas a estrutura de seções está incompleta/inventada —
        // nesses casos a viagem passaria como "finalizada" sem documentação,
        // links, checklist etc.
        const needsReformat = isItineraryMessage(full)
          ? !hasRequiredItinerarySections(full)
          : looksLikeItineraryAttempt(full);

        if (needsReformat) {
          const REFORMAT_INSTRUCTION = `Sua resposta anterior fechou a viagem FORA do formato oficial do app. Reescreva tudo estritamente no formato oficial do roteiro completo, sem fazer nenhuma pergunta e sem nenhum comentário antes ou depois. A primeira linha deve ser exatamente "${ITINERARY_MARKER}", seguida das seções de nível 2 exigidas, com "### Dia N: título do dia" (dois pontos, nunca travessão) e os marcadores [voo]/[refeição]/[passeio]/[transporte].

IMPORTANTE — ANCORAGEM: mesmo que suas respostas anteriores nesta mesma conversa tenham usado títulos diferentes (ex.: "Roteiro Detalhado", "Resumo da Viagem", "Links Úteis", "Recomendações Importantes", tabelas de custo, ou qualquer outra estrutura própria), IGNORE esses títulos anteriores — eles estavam errados. Use exatamente os 9 títulos listados abaixo, com essas palavras e emojis exatos, nesta ordem exata, mesmo que isso signifique usar um título diferente do que você mesma usou antes nesta conversa:

## 📄 Documentação e Requisitos
## 🏨 Hospedagem Sugerida
## 🗓️ Roteiro Dia a Dia
## 🍽️ Lista de Restaurantes
## 🔗 Links para Reservas
## ✅ Checklist Personalizado
## 🧭 Essencial
## 🎒 Recomendações
## 💡 Dicas Finais

REGRAS:
1. Fatos concretos já decididos sobre ESSA viagem (cidades e rota, hospedagem sugerida, atividades do dia a dia já escritas, restaurantes, datas e valores) devem ser mantidos exatamente como estão — não invente, não troque e não remova nenhum desses fatos.
2. MAS as seções estruturais obrigatórias do formato (Documentação e Requisitos, Essencial, Recomendações, Links para Reservas, Dicas Finais) SEMPRE precisam ser preenchidas com conteúdo real, seguindo as regras de conteúdo de cada seção definidas no seu prompt do sistema — mesmo que a resposta anterior não tenha mencionado nada disso. Ou seja: documentação = passaporte/visto/vacinas + aviso de confirmar na fonte oficial; essencial = seguro viagem, câmbio, voltagem, idioma, fuso, telefone de emergência; recomendações = mala, costumes locais, segurança específica do destino; links = os links de busca genéricos padrão para os meios de transporte, hospedagem e passeios aplicáveis. Deixar qualquer uma dessas seções vazia, com "sem informações" ou com texto genérico é um erro de formatação tão grave quanto inventar fatos novos da viagem.
3. Cada atividade [passeio] deve ter NO MÁXIMO UM marcador {{LOCAL: Nome, Cidade}} por linha, sempre no final da linha, referente ao lugar principal daquela atividade — nunca vários marcadores {{LOCAL: ...}} dentro da mesma frase, e nunca no meio do texto.
   Em "Hospedagem Sugerida" e "Lista de Restaurantes", mantenha ou inclua um marcador {{FOTO: Nome exato do lugar, Cidade}} para cada hotel e restaurante.
4. "Essencial", "Recomendações" e "Dicas Finais" são TRÊS seções separadas, cada uma com seu próprio título "## ..." e conteúdo DIFERENTE. NUNCA junte duas ou três em um título só (ex.: "## 💡 Essencial, Recomendações e Dicas Finais" é erro) e NUNCA repita o mesmo parágrafo em mais de uma delas:
   - Essencial = seguro viagem, câmbio/dinheiro, voltagem, idioma, fuso horário, telefone de emergência. Ex.: "**Seguro viagem:** recomendado, com cobertura para aventura. / **Dinheiro:** leve R$ 300 em espécie. / **Voltagem:** 127V. / **Fuso:** igual a Brasília. / **Emergência:** 190 e 192."
   - Recomendações = mala conforme o clima, costumes locais, segurança específica do destino. Ex.: "**Mala:** roupas de secagem rápida e corta-vento. / **Costumes:** guias credenciados são exigidos nas trilhas. / **Segurança:** não entre nos poços com protetor solar."
   - Dicas Finais = economia e otimização da viagem. Ex.: "**Compre os voos com 2 a 3 meses de antecedência.** / **Feche os passeios em pacote** para baratear. / **Prefira pousada com café da manhã incluso.**"
5. DOMÍNIOS PERMITIDOS em "Links para Reservas" — os ÚNICOS links aceitos são exatamente estes para cada grupo aplicável, e SEMPRE inclua os grupos "### Seguro Viagem", "### Chip e Internet" e "### Transfer e Guarda-Volumes" (além dos grupos de transporte/hospedagem/passeios aplicáveis):
   - Voos: [Kayak Voos](https://www.kayak.com.br/flights/{ORIGEM_IATA}-{DESTINO_IATA}/{DATA_IDA}/{DATA_VOLTA}) (sem os trechos de data quando as datas não estão definidas; se não souber o código IATA, use https://www.kayak.com.br/flights), [Passagens Promo](https://www.passagenspromo.com.br/), [Skyscanner](https://www.skyscanner.com.br/transporte/passagens-aereas/{origem_iata}/{destino_iata}/{AAMMDD_IDA}/{AAMMDD_VOLTA}/) (minúsculas; sem os trechos de data quando as datas não estão definidas; se não souber o código, use https://www.skyscanner.com.br/), [Google Flights](https://www.google.com/travel/flights?q=voos%20de%20{ORIGEM}%20para%20{DESTINO}%20em%20{DATA}) e [AirHelp · Direitos em voo atrasado/cancelado](https://www.airhelp.com/pt-br/)
   - Trem (quando houver trem na Europa/EUA): [Omio](https://www.omio.com.br/)
   - Ferry (quando houver ilhas ou travessias costeiras como Grécia, Costa Amalfitana/Capri, Croácia, Baleares): [Ferryhopper · Ferries e Travessias](https://www.ferryhopper.com/pt/)
   - Ônibus: [ClickBus](https://www.clickbus.com.br/) (sempre só a home, sem tentar completar — o ClickBus exige o terminal exato, que não dá pra adivinhar) e [Buser](https://www.buser.com.br/onibus/{ORIGEM_SLUG}/{DESTINO_SLUG}?ida={DATA_IDA}) — {ORIGEM_SLUG}/{DESTINO_SLUG} são cidade+UF em minúsculas com hífen (ex.: "sao-paulo-sp"), {DATA_IDA} é a data real de ida (AAAA-MM-DD)
   - Carro Alugado: [Kayak Carros](https://www.kayak.com.br/cars), [Rentcars](https://www.rentcars.com/) e [Discover Cars](https://www.discovercars.com/)
   - Hospedagem: [Booking.com](https://www.booking.com/searchresults.pt-br.html?ss={NOME_HOSPEDAGEM}%2C%20{CIDADE}&checkin={DATA_CHECKIN}&checkout={DATA_CHECKOUT}) e [Vrbo · Casas e Apartamentos](https://www.vrbo.com/pt-br/search?destination={CIDADE}&d1={DATA_CHECKIN}&d2={DATA_CHECKOUT})
   - Passeios: [GetYourGuide](https://www.getyourguide.com/s/?q={NOME_PASSEIO}%2C%20{CIDADE}), [Viator](https://www.viator.com/searchResults/all?text={NOME_PASSEIO}%2C%20{CIDADE}), [Klook · Parques, Ásia e Experiências](https://www.klook.com/pt-BR/), [Tiqets](https://www.tiqets.com/pt/) e [Civitatis](https://www.civitatis.com/pt/) — Klook, Tiqets e Civitatis são SEMPRE só a página inicial, sem parâmetro
   - Seguro Viagem: [Real Seguro Viagem](https://www.seguroviagem.srv.br/) e [Seguros Promo](https://www.segurospromo.com.br/)
   - Chip e Internet: [Airalo](https://www.airalo.com/{PAIS_SLUG}-esim) ({PAIS_SLUG} = país em inglês minúsculo com hífen; se dentro do Brasil, use https://www.airalo.com/ sem slug) e [Holafly · eSIM Dados Ilimitados](https://esim.holafly.com/pt/)
   - Câmbio e Conta Global (em viagens internacionais): [Wise](https://wise.com/br/) e [Nomad](https://www.nomadglobal.com/)
   - Transfer e Guarda-Volumes: [Kiwitaxi · Transfer Aeroporto](https://www.kiwitaxi.com/), [Welcome Pickups · Transfer Receptivo](https://www.welcomepickups.com/), [Radical Storage · Guarda-Volumes de Malas](https://radicalstorage.com/pt) e [Bounce / Nannybag · Guarda-Volumes](https://pt.bounce.com/)
   NUNCA use um domínio fora dessa lista, mesmo que uma agência/empresa específica tenha sido mencionada em texto na conversa — o link sempre vai para um dos domínios acima.

REGRAS DE QUALIDADE (obrigatórias): (a) em Viagem Completa, o primeiro item do Dia 1 é um item [voo] de ida com companhia, duração aproximada e estimativa em R$ por pessoa (ida e volta), e o último item do último dia é um [voo] de volta; em Apenas Passeios não use [voo]. (b) Os links Kayak Voos e Skyscanner usam os códigos IATA da rota nos formatos indicados acima, sem os trechos de data quando as datas não estão definidas. (c) Se a soma estimada de voo, hospedagem, passeios e alimentação passar do orçamento por pessoa do perfil, o PRIMEIRO item de "Dicas Finais" é "**Atenção ao orçamento:**" com quanto passa e 2 ou 3 ajustes concretos. (d) No máximo 3 itens [passeio] por dia no ritmo Moderado (2 no Relaxado, 5 no Intenso); atrações escolhidas que não couberem vão para um item "**Ficaram de fora:**" em "Dicas Finais". (e) Nenhum travessão (— ou –) em nenhum texto; português do Brasil natural e nomes de lugares corretos. (f) Seguro viagem, visto e vacina só são "obrigatórios" se forem exigidos de brasileiros no destino: para brasileiros no espaço Schengen o seguro é recomendado, não exigido. Para destinos Schengen cite o EES (digitais e foto na primeira entrada) e diga que o ETIAS ainda não está em vigor e que a data deve ser conferida no site oficial da UE, sem inventar datas. (g) Em "Hospedagem Sugerida" liste SÓ a hospedagem escolhida na conversa, uma por cidade; se a pessoa não escolheu, liste uma única opção (a melhor para o perfil), nunca "A ou B". (h) O preço do voo usa a pesquisa web do perfil ("__research") quando houver; sem ela, use uma faixa conservadora (prefira o limite mais alto) e escreva que é estimativa sem consulta em tempo real. (i) Não use palavras em inglês entre parênteses ou em itálico (como pickpockets), salvo nomes próprios. (j) Em "Carro Alugado", o Discover Cars pode usar https://www.discovercars.com/{pais-em-ingles}/{cidade-em-ingles} em minúsculas com hífen (ex.: /portugal/lisbon, /france/paris) só se você tiver certeza do país e da cidade; senão use https://www.discovercars.com/.

Responda somente com o roteiro reformatado.`;

          // Até 2 tentativas de reescrita: se a primeira não passar na validação, tenta de novo.
          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              const fixRes = await callGeminiWithRetry([
                ...conversation,
                { role: "assistant", content: full },
                { role: "user", content: REFORMAT_INSTRUCTION },
              ]);
              if (fixRes.ok) {
                const fixData = (await fixRes.json()) as {
                  choices?: Array<{ message?: { content?: string } }>;
                };
                const fixed = fixData.choices?.[0]?.message?.content ?? "";
                // Só aceita o texto reformatado se ele passou nas duas validações:
                // marcador presente E estrutura de seções completa. Caso
                // contrário, mantém o `full` original (mesma lógica de falha
                // silenciosa: melhor salvar o que tem do que travar).
                if (
                  fixed.trim() &&
                  isItineraryMessage(fixed) &&
                  hasRequiredItinerarySections(fixed)
                ) {
                  full = fixed;
                  break;
                }
              }
            } catch {
              // Falha silenciosa: melhor salvar o texto original do que travar a conversa.
            }
          }
        }

        mark("reformatacao");
        if (isItineraryMessage(full)) {
          const serviceType = (trip.profile as { service_type?: unknown } | null)?.service_type;
          if (serviceType === "Apenas Passeios") full = stripForToursOnly(full);
          const callsLeft = MAX_EXTERNAL_CALLS - RESERVED_CALLS - aiCalls;
          full = await resolvePlacePhotos(
            ensurePhotoMarkers(full, trip.destination),
            Math.min(MAX_NEW_PHOTOS, newPhotosWithin(callsLeft)),
          );
        }

        mark("fotos");

        // Tenta gravar duas vezes e avisa a tela se não der: antes a falha era
        // silenciosa e a resposta sumia ao recarregar a página.
        let saved = false;
        for (let attempt = 0; attempt < 2 && !saved; attempt += 1) {
          const { error: saveError } = await supabase
            .from("messages")
            .insert({ trip_id: trip.id, role: "assistant", content: full });
          saved = !saveError;
          if (saveError) console.error("chat: falha ao gravar resposta", saveError.message);
        }

        mark("gravacao");
        console.log(
          "chat tempos",
          JSON.stringify({
            ...timings,
            total: Date.now() - startedAt,
            chamadas_ia: aiCalls,
            reformatou: needsReformat,
            roteiro: isItineraryMessage(full),
            caracteres: full.length,
          }),
        );

        const normalizedFinal = finishReason.toLowerCase().replace(/_/g, "");
        const stillTruncated =
          (normalizedFinal === "length" || normalizedFinal === "maxtokens") &&
          round >= MAX_CONTINUATIONS;

        return json(
          {
            content: full,
            truncated: stillTruncated,
            saved,
          },
          200,
        );
      },
    },
  },
});
