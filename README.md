# Luna · Concierge Digital de Viagens

Aplicação web da **Luna**, concierge digital de viagens com inteligência artificial em português do Brasil.

## Stack

- **Framework:** TanStack Start + TanStack Router + React 19 (TypeScript)
- **Estilização:** Tailwind CSS v4 + componentes Radix UI (`shadcn/ui`)
- **Backend e Auth:** Supabase (`sa-east-1`, São Paulo)
- **Hospedagem e Edge SSR:** Cloudflare Workers (com cron anti-pausa a cada 3 dias)
- **IA e Mapas:** Google Gemini (`src/lib/ai-config.ts`), Google Places API (New) e Google Maps Embed API
- **Gerenciador e Build:** Bun (`bun.lock`) + Vite 8 + Nitro (Cloudflare Workers)

## Variáveis de ambiente

As chaves públicas de cliente (`VITE_SUPABASE_*`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `VITE_GOOGLE_MAPS_EMBED_KEY`) ficam em `.env`.

Os segredos de servidor **nunca** devem ser versionados e ficam configurados em **Variables and Secrets** do Worker na Cloudflare (ou em `.env.local` para desenvolvimento local; veja `.env.example`):

- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `GOOGLE_MAPS_API_KEY`
- `VITE_SITE_URL` (opcional; URL canônica pública)
- `VITE_CONTACT_EMAIL` (opcional; e-mail exibido em `/privacidade` e `/termos`)

## Comandos locais

```bash
bun install
bun run dev       # servidor de desenvolvimento
bun run build     # build de produção (gera .output e atualiza routeTree.gen.ts)
bun run lint      # verificação ESLint + Prettier
bun run format    # formatação com Prettier
```

## Rotas principais

- `/` · Página inicial e apresentação da concierge
- `/chat` · Questionário guiado pela Luna (com atalho em texto livre e retomada pós-login)
- `/auth` e `/reset-password` · Autenticação (e-mail/senha, Google OAuth e recuperação de senha)
- `/minhas-viagens` e `/minhas-viagens/$tripId` · Conversa contínua, escolha de atrações (`SwipeFlow`), mapa por dia, edição do roteiro e exportação em PDF
- `/perfil` · Preferências persistentes de viagem e programas de milhas
- `/roteiro/$token` · Página pública somente leitura de roteiro compartilhado (com links e mídias sanitizados)
- `/privacidade` e `/termos` · Política de privacidade (LGPD) e termos de uso

## Medição do funil (`src/lib/funnel.ts`)

Cada etapa que a pessoa percorre vira uma linha na tabela `funnel_events` (gravada só pelo servidor, em `src/lib/funnel.functions.ts`), ligada a um id anônimo do navegador (`luna:sid` no localStorage). Etapas: `landing_cta`, `intake_iniciado`, `intake_concluido`, `login_pedido`, `viagem_criada`, `roteiro_gerado` e `erro_resposta`. O clique em link de reserva ainda não é medido.

## Monetização e Links de Afiliados (`src/lib/affiliates.ts`)

Todos os links de reserva (na seção _Hospedagem Sugerida_, nos itens `[passeio]` do _Roteiro Dia a Dia_, nas abas de _Links para Reservas_, nos roteiros públicos `/roteiro/$token` e no **PDF** baixado) passam automaticamente por `decorateAffiliateUrl` em `src/lib/affiliates.ts`.

Basta preencher os códigos conforme cada cadastro for aprovado (veja todos os nomes em `.env.example`):

1. **Stay22 (Booking, Expedia, Hotels.com, Vrbo, Agoda):** `VITE_AFFILIATE_STAY22_AID`
2. **Travelpayouts (GetYourGuide, Viator etc.):** `VITE_TRAVELPAYOUTS_SCRIPT_SRC` (script automático no site) e/ou `VITE_TRAVELPAYOUTS_MARKER` + `VITE_TRAVELPAYOUTS_TRS` + `VITE_TP_PROGRAM_*` (também monetiza links dentro do PDF)
3. **Skyscanner (Impact):** `VITE_AFFILIATE_SKYSCANNER_IMPACT_BASE`
4. **ClickBus:** `VITE_AFFILIATE_CLICKBUS_BASE` ou `VITE_AFFILIATE_CLICKBUS_REF`
5. **Buser (Admitad):** `VITE_AFFILIATE_BUSER_ADMITAD_BASE`
6. **Rentcars:** `VITE_AFFILIATE_RENTCARS_CODE` ou `VITE_AFFILIATE_RENTCARS_BASE`
7. **Discover Cars:** `VITE_TP_PROGRAM_DISCOVERCARS` ou `VITE_AFFILIATE_DISCOVERCARS_AID`
8. **Real Seguro Viagem:** `VITE_AFFILIATE_REALSEGURO_CODE`
9. **Seguros Promo:** `VITE_AFFILIATE_SEGUROSPROMO_CODE`
10. **Airalo (Impact / Travelpayouts):** `VITE_AFFILIATE_AIRALO_IMPACT_BASE` ou `VITE_TP_PROGRAM_AIRALO`
11. **Kiwitaxi:** `VITE_TP_PROGRAM_KIWITAXI` ou `VITE_AFFILIATE_KIWITAXI_PAP`
12. **Civitatis:** `VITE_AFFILIATE_CIVITATIS_AID`
