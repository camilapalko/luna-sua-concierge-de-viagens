// URL pública e definitiva do site publicado. Usada especialmente em links de
// compartilhamento de roteiro e redirecionamentos de e-mail para garantir que
// apontem sempre para o domínio público oficial.
export const SITE_URL =
  (import.meta.env["VITE_SITE_URL"] as string | undefined) || "https://lunaviagens.com";

// E-mail oficial de contato exibido nas páginas de privacidade, termos e rodapé.
export const CONTACT_EMAIL =
  (import.meta.env["VITE_CONTACT_EMAIL"] as string | undefined) ||
  "lunaconciergedeviagens@gmail.com";
