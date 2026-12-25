/** Traduz os erros do Supabase Auth, que chegam em inglês, para a voz da Luna. */
const RULES: Array<[RegExp, string]> = [
  [/invalid login credentials|invalid_credentials/i, "E-mail ou senha não conferem."],
  [
    /email not confirmed|email_not_confirmed/i,
    "Falta confirmar seu e-mail. Procure a nossa mensagem na caixa de entrada ou no spam.",
  ],
  [
    /already registered|user_already_exists|email_exists/i,
    "Esse e-mail já tem conta. Use a aba Entrar.",
  ],
  [
    /weak_password|password should|password is/i,
    "Escolha uma senha mais forte, com pelo menos 8 caracteres.",
  ],
  [/same_password|different from the old/i, "A nova senha precisa ser diferente da atual."],
  [
    /rate limit|too many|over_.*_limit|security purposes/i,
    "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.",
  ],
  [
    /not authorized|address .* is invalid|email_address_invalid|invalid format|validate email/i,
    "Não consegui usar esse e-mail. Confira se está escrito certo.",
  ],
  [/fetch|network/i, "Parece que a conexão caiu. Confira a internet e tente de novo."],
];

export function authErrorMessage(
  error: { message?: string | undefined; code?: string | undefined } | null,
): string {
  const raw = `${error?.code ?? ""} ${error?.message ?? ""}`;
  return (
    RULES.find(([pattern]) => pattern.test(raw))?.[1] ??
    "Não consegui concluir agora. Tente de novo em instantes."
  );
}
