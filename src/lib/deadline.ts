/**
 * fetch com tempo limite TOTAL (todas as tentativas somadas). Sem isso, uma
 * chamada lenta da IA deixava a pessoa mais de um minuto olhando um ícone girar.
 * Ao estourar o prazo lança erro: quem chama decide o plano B.
 */
export async function fetchWithDeadline(
  url: string,
  init: RequestInit,
  { totalMs, retryDelaysMs = [800] }: { totalMs: number; retryDelaysMs?: number[] },
): Promise<Response> {
  const signal = AbortSignal.timeout(totalMs);
  const startedAt = Date.now();
  let res = await fetch(url, { ...init, signal });
  for (const delay of retryDelaysMs) {
    if (res.status !== 429 && res.status < 500) break;
    // Não vale tentar de novo se quase não sobra tempo para a resposta chegar.
    if (Date.now() - startedAt + delay > totalMs * 0.6) break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    res = await fetch(url, { ...init, signal });
  }
  return res;
}
