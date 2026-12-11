import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de privacidade · Luna" },
      {
        name: "description",
        content: "Como a Luna coleta, usa e protege os dados das pessoas que planejam viagens.",
      },
    ],
  }),
  component: Privacidade,
});

// RASCUNHO: revisar com um profissional (LGPD) antes de considerar definitivo.
function Privacidade() {
  return (
    <LegalPage title="Política de privacidade" updated="novembro de 2026">
      <p>
        A Luna é uma concierge digital de viagens. Esta página explica quais dados tratamos, para
        quê, e quais são os seus direitos conforme a Lei Geral de Proteção de Dados (LGPD).
      </p>

      <section>
        <h2>Quais dados coletamos</h2>
        <ul>
          <li>Conta: e-mail e senha (ou identificação da conta Google, se você entrar por ela).</li>
          <li>
            Viagens: destino, datas, orçamento, preferências, perfil de viajante e as mensagens da
            conversa com a Luna.
          </li>
          <li>Roteiros gerados, incluindo os que você decidir compartilhar por link.</li>
          <li>
            Uso do site: as etapas do planejamento que você percorre (por exemplo, começar ou
            concluir o questionário), ligadas a um identificador anônimo guardado no seu navegador,
            para entendermos onde melhorar a experiência.
          </li>
        </ul>
      </section>

      <section>
        <h2>Para que usamos</h2>
        <ul>
          <li>Montar e salvar os seus roteiros e continuar a conversa de onde parou.</li>
          <li>Lembrar suas preferências para não repetir as mesmas perguntas.</li>
          <li>Manter a segurança e o funcionamento do serviço.</li>
        </ul>
      </section>

      <section>
        <h2>Com quem compartilhamos</h2>
        <ul>
          <li>Provedor de banco de dados e autenticação (Supabase, por meio do Lovable Cloud).</li>
          <li>
            Google (modelo de inteligência artificial Gemini, Google Places e Google Maps): o texto
            da conversa e os nomes de lugares são enviados para gerar respostas, fotos e mapas.
          </li>
          <li>
            Links de reserva podem levar a sites de parceiros. Ao clicar, passam a valer as
            políticas desses sites, e a Luna pode receber comissão por reservas feitas por eles.
          </li>
        </ul>
        <p>Não vendemos os seus dados.</p>
      </section>

      <section>
        <h2>Roteiros compartilhados</h2>
        <p>
          Quem tiver o link de um roteiro que você compartilhou consegue ver o roteiro, mas não a
          conversa. Você pode desativar o link a qualquer momento na própria viagem.
        </p>
      </section>

      <section>
        <h2>Seus direitos</h2>
        <p>
          Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados, e revogar
          consentimentos. Excluir uma viagem remove também as mensagens dela.
        </p>
        {CONTACT_EMAIL ? (
          <p>
            Para exercer esses direitos, fale com a gente em{" "}
            <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        ) : null}
      </section>

      <section>
        <h2>Retenção e segurança</h2>
        <p>
          Guardamos os dados enquanto a conta existir. As informações trafegam por conexão segura e
          cada pessoa só acessa as próprias viagens.
        </p>
      </section>
    </LegalPage>
  );
}
