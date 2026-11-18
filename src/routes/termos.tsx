import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de uso · Luna" },
      { name: "description", content: "Condições para usar a Luna, concierge digital de viagens." },
    ],
  }),
  component: Termos,
});

// RASCUNHO: revisar com um profissional antes de considerar definitivo.
function Termos() {
  return (
    <LegalPage title="Termos de uso" updated="novembro de 2026">
      <section>
        <h2>O que a Luna é</h2>
        <p>
          A Luna ajuda a planejar viagens: conversa com você, sugere roteiros e organiza links para
          reserva. A Luna não vende passagens, hospedagens nem passeios, e não faz reservas por
          você.
        </p>
      </section>

      <section>
        <h2>Informações sobre viagens</h2>
        <p>
          Os roteiros são sugestões geradas por inteligência artificial e podem conter erros ou
          estar desatualizados. Preços, horários, disponibilidade, vistos, vacinas e regras de
          entrada precisam ser confirmados nas fontes oficiais antes de qualquer compra.
        </p>
      </section>

      <section>
        <h2>Links de parceiros</h2>
        <p>
          Alguns links levam a sites de terceiros e podem ser links de afiliados: se você reservar
          por eles, a Luna pode receber uma comissão, sem custo adicional para você. A compra é
          sempre um contrato entre você e o site parceiro.
        </p>
      </section>

      <section>
        <h2>Sua conta</h2>
        <ul>
          <li>Você é responsável por manter a sua senha em segurança.</li>
          <li>Não use o serviço para fins ilegais nem tente sobrecarregá-lo ou burlar limites.</li>
          <li>Podemos suspender contas que descumpram estes termos.</li>
        </ul>
      </section>

      <section>
        <h2>Mudanças</h2>
        <p>
          Podemos atualizar estes termos. A data da última atualização fica no topo desta página.
        </p>
        {CONTACT_EMAIL ? (
          <p>
            Dúvidas? Escreva para{" "}
            <a className="text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        ) : null}
      </section>
    </LegalPage>
  );
}
