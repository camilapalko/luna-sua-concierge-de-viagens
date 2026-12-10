# Luna · Concierge Digital de Viagens

Aplicação web da **Luna**, concierge digital de viagens com inteligência artificial em português do Brasil.

## Stack

- **Framework:** TanStack Start + TanStack Router + React 19 (TypeScript)
- **Estilização:** Tailwind CSS v4 + componentes Radix UI (`shadcn/ui`)
- **Backend e Auth:** Supabase (gerenciado via Lovable Cloud)
- **IA e Mapas:** Google Gemini (`src/lib/ai-config.ts`), Google Places API (New) e Google Maps Embed API
- **Gerenciador e Build:** Bun (`bun.lock`) + Vite 8 + Nitro (Cloudflare Workers)

## Variáveis de ambiente

As chaves públicas de cliente (`VITE_SUPABASE_*`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `VITE_GOOGLE_MAPS_EMBED_KEY`) ficam em `.env` (mantido pelo Lovable Cloud).

Os segredos de servidor **nunca** devem ser versionados e ficam configurados nos Secrets do ambiente (ou em `.env.local` para desenvolvimento local; veja `.env.example`):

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
