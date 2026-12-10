// Rate limiter leve em memória (por isolate/instância) para proteger rotas
// públicas e chamadas de IA contra disparos automatizados, sem exigir tabela
// extra no banco. Não substitui um limite global distribuído, mas corta loops
// e abuso por IP/usuário dentro da mesma borda (Cloudflare Worker / Node).

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 4000;

export function clientKeyFromRequest(req: Request | undefined | null, fallback = "anon"): string {
  if (!req?.headers) return fallback;
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return (xff.split(",")[0] ?? fallback).trim();
  return fallback;
}

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= maxRequests) {
    return false;
  }

  current.count += 1;
  return true;
}
