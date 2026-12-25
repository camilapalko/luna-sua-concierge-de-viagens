import { isBroadDestination } from "@/lib/destination-scope";

export type Answers = Record<string, string | string[]>;

export type MilesProgram = { program: string; notes?: string };

export type IntakeQuestion = {
  id: string;
  prompt: string;
  type: "single" | "multi" | "text" | "dates";
  options?: string[];
  suggestions?: string[];
  placeholder?: string;
  label: string;
  skip?: (a: Answers) => boolean;
  // Quando a pergunta ou as sugestões mudam conforme o que já foi respondido.
  promptFor?: (a: Answers) => string;
  suggestionsFor?: (a: Answers) => string[];
};

export const DATES_UNKNOWN = "Datas ainda não definidas";

export function questionPrompt(q: IntakeQuestion, a: Answers): string {
  return q.promptFor?.(a) ?? q.prompt;
}

export function questionSuggestions(q: IntakeQuestion, a: Answers): string[] {
  return q.suggestionsFor?.(a) ?? q.suggestions ?? [];
}

const isOnlyTours = (a: Answers) => a["service_type"] !== "Viagem Completa";

export const DETAILS_SKIP = "Já pode montar";
export const DETAILS_MORE = "Quero detalhar agora";

// Perguntas de detalhe so aparecem para quem escolheu detalhar.
const skipDetails = (a: Answers) => a["details_choice"] !== DETAILS_MORE;

// O questionario tem duas partes: o essencial (destino, datas, quem vai,
// orcamento e interesses) e, so para quem quiser, os detalhes (voo,
// hospedagem, ritmo, restricoes, pedidos). A divisao existe porque 19
// perguntas no celular faziam muita gente parar no meio. Dentro de cada parte,
// a ordem segue blocos que fazem sentido conversar juntos, um assunto de
// cada vez, em vez de pular entre temas: (1) quem/o quê, (2) quando, (3) com
// quem, (4) orçamento, (5) logística de voo/hospedagem, (6) preferências de
// experiência, (7) pedidos finais. Isso evita, por exemplo, perguntar sobre
// flexibilidade de datas bem longe da pergunta de datas, ou perguntar
// orçamento em R$ e só muito depois perguntar de novo (com outras palavras)
// se a pessoa quer algo econômico ou de luxo.
export const INTAKE_QUESTIONS: IntakeQuestion[] = [
  {
    id: "service_type",
    label: "Tipo de serviço",
    prompt:
      "Oi! Eu sou a Luna ✨ Vou te ajudar a planejar algo inesquecível. Primeiro: você quer uma viagem completa (voos, hospedagem e roteiro) ou apenas passeios?",
    type: "single",
    options: ["Viagem Completa", "Apenas Passeios"],
  },
  {
    id: "origin",
    label: "Origem",
    prompt: "De onde você vai partir?",
    type: "text",
    placeholder: "Cidade de origem",
    suggestions: [
      "São Paulo",
      "Rio de Janeiro",
      "Belo Horizonte",
      "Brasília",
      "Salvador",
      "Curitiba",
      "Fortaleza",
      "Recife",
    ],
    skip: isOnlyTours,
  },
  {
    id: "destination",
    label: "Destino",
    prompt: "Para onde vamos? Pode ser um país, uma cidade ou uma região.",
    type: "text",
    placeholder: "Destino dos sonhos",
    suggestions: [
      "Europa",
      "Estados Unidos",
      "Japão",
      "Argentina",
      "Portugal",
      "Tailândia",
      "México",
      "Fernando de Noronha",
      "Nordeste Brasileiro",
      "Patagônia",
    ],
  },
  {
    id: "destination_specifics",
    label: "Lugares específicos",
    prompt:
      "Já tem cidades ou regiões específicas em mente dentro desse destino, ou prefere que eu monte a rota?",
    type: "text",
    placeholder: "Digite as cidades (ex: Roma, Florença e Veneza)",
    suggestions: ["Pode montar a rota pra mim"],
    // Quem já disse a cidade (ou veio de um guia com a rota pronta) não responde de novo.
    skip: (a) => a["destination"] !== undefined && !isBroadDestination(a["destination"]),
  },
  {
    id: "dates",
    label: "Datas",
    prompt: "Quais são as datas da viagem?",
    type: "dates",
  },
  {
    id: "trip_duration",
    label: "Duração da viagem",
    prompt: "Sem problema! Mais ou menos quantos dias você pretende viajar?",
    type: "text",
    placeholder: "Ex: 7 dias",
    suggestions: ["3 dias", "5 dias", "7 dias", "10 dias", "15 dias", "21 dias ou mais"],
    skip: (a) => a["dates"] !== DATES_UNKNOWN,
  },
  {
    id: "travel_month",
    label: "Mês pretendido",
    prompt: "E tem ideia do mês? Preço e clima mudam bastante durante o ano.",
    type: "single",
    options: [
      "Janeiro",
      "Fevereiro",
      "Março",
      "Abril",
      "Maio",
      "Junho",
      "Julho",
      "Agosto",
      "Setembro",
      "Outubro",
      "Novembro",
      "Dezembro",
      "Ainda não sei",
    ],
    skip: (a) => a["dates"] !== DATES_UNKNOWN,
  },
  {
    id: "travelers",
    label: "Companhia",
    prompt: "Com quem você vai viajar?",
    type: "single",
    options: ["Sozinho(a)", "Em casal", "Família", "Amigos"],
  },
  {
    id: "num_travelers",
    label: "Número de viajantes",
    prompt: "Quantas pessoas viajam no total?",
    type: "text",
    placeholder: "Número de pessoas",
    suggestions: ["2", "3", "4", "5", "6", "7", "8+"],
    skip: (a) => a["travelers"] === "Sozinho(a)" || a["travelers"] === "Em casal",
  },
  {
    id: "children_ages",
    label: "Idade das crianças",
    prompt: "Quantas crianças vão e qual a idade aproximada de cada uma?",
    type: "text",
    placeholder: "Ex: 2 crianças, 5 e 8 anos",
    suggestions: [
      "Sem crianças",
      "1 criança pequena (0-4 anos)",
      "Crianças de 5-12 anos",
      "Adolescentes",
    ],
    skip: (a) => a["travelers"] !== "Família",
  },
  {
    id: "budget_per_person",
    label: "Orçamento por pessoa",
    prompt: "Qual o orçamento aproximado por pessoa, já contando voo, hospedagem e passeios?",
    promptFor: (a) =>
      isOnlyTours(a)
        ? "Qual o orçamento aproximado por pessoa para os passeios?"
        : "Qual o orçamento aproximado por pessoa, já contando voo, hospedagem e passeios?",
    suggestionsFor: (a) =>
      isOnlyTours(a)
        ? ["Até R$ 500", "R$ 500 a R$ 1.500", "R$ 1.500 a R$ 3.000", "Acima de R$ 3.000"]
        : [
            "Até R$ 3.000",
            "R$ 3.000 a R$ 6.000",
            "R$ 6.000 a R$ 10.000",
            "R$ 10.000 a R$ 20.000",
            "Acima de R$ 20.000",
          ],
    type: "text",
    placeholder: "Ex: R$ 8.000",
  },
  {
    id: "interests",
    label: "Interesses",
    prompt: "O que você mais quer viver nessa viagem? (pode escolher vários)",
    type: "multi",
    options: [
      "Cultura & História",
      "Natureza & Aventura",
      "Gastronomia",
      "Relaxamento",
      "Vida Noturna",
      "Compras",
      "Parques Temáticos & Diversão",
    ],
  },
  {
    id: "route_choice",
    label: "Rota",
    prompt: "Pensei em algumas ideias de rota pra você. Qual combina mais? (ou escreva a sua)",
    type: "text",
    placeholder: "Ex: Lisboa e Porto",
    suggestions: [],
    // Aparece logo após interesses sempre que a pessoa pediu pra Luna montar a
    // rota (mesmo se ela depois escolher "Já pode montar" nos detalhes).
    skip: (a) => a["destination_specifics"] !== "Pode montar a rota pra mim",
  },
  {
    id: "details_choice",
    label: "Detalhes",
    // Divide o questionario em duas partes: o essencial acima e os detalhes
    // (voo, hospedagem, ritmo, restricoes...) abaixo. Quem escolhe "Já pode
    // montar" pula direto pro fim, e a Luna pergunta o que faltar na conversa.
    prompt:
      "Já tenho o essencial! Quer ajustar detalhes de voo, hospedagem e ritmo agora, ou prefere que eu pergunte o que faltar durante a conversa?",
    type: "single",
    options: [DETAILS_SKIP, DETAILS_MORE],
  },
  {
    id: "date_flexibility",
    label: "Flexibilidade de datas",
    prompt: "Suas datas são flexíveis?",
    type: "single",
    options: ["Datas fixas", "Flexível 1 a 3 dias", "Flexível 1 semana", "Bem flexível"],
    // Não faz sentido perguntar se as datas são flexíveis quando a pessoa
    // ainda nem escolheu quando vai viajar — essa pergunta só importa depois
    // que já existe uma data de referência para ser (in)flexível em torno dela.
    skip: (a) => skipDetails(a) || isOnlyTours(a) || a["dates"] === DATES_UNKNOWN,
  },
  {
    id: "budget",
    label: "Estilo de viagem",
    // Fica logo depois do orçamento em R$ de propósito: ali é "quanto",
    // aqui é "que tipo de experiência" (ex.: dá pra ter um orçamento alto e
    // ainda assim preferir uma viagem mais simples/econômica no estilo).
    prompt: "E dentro desse valor, qual estilo de viagem combina mais com você?",
    type: "single",
    options: ["Econômico", "Moderado", "Luxo", "Flexível"],
    skip: skipDetails,
  },
  {
    id: "flight_time_pref",
    label: "Horário de voo",
    prompt: "Você prefere voar em qual horário?",
    type: "single",
    options: ["Manhã", "Tarde", "Noite", "Tanto faz"],
    skip: (a) => skipDetails(a) || isOnlyTours(a),
  },
  {
    id: "airline_pref",
    label: "Preferência de companhia aérea",
    prompt: "Você tem alguma companhia aérea preferida?",
    type: "single",
    options: [
      "Só quero voar por uma companhia específica",
      "Tenho preferência, mas topo outra se for mais barata ou tiver horário melhor",
      "Sem preferência",
    ],
    skip: (a) => skipDetails(a) || isOnlyTours(a),
  },
  {
    id: "airline_name",
    label: "Qual companhia",
    prompt: "Qual companhia?",
    type: "single",
    options: ["LATAM", "GOL", "Azul", "Companhia internacional"],
    skip: (a) => skipDetails(a) || isOnlyTours(a) || a["airline_pref"] === "Sem preferência",
  },
  {
    id: "usar_milhas",
    label: "Uso de milhas",
    prompt:
      "Vi no seu perfil que você tem milhas cadastradas. Quer que eu considere usá-las nessa viagem?",
    type: "single",
    options: ["Sim, considere minhas milhas", "Não, prefiro comprar passagem", "Tanto faz"],
    // "__hasMiles" é preenchido na tela de chat a partir do perfil salvo (ver
    // chat.tsx) — não é uma pergunta visível, só um sinal pra saber se vale a
    // pena perguntar isso aqui.
    skip: (a) => skipDetails(a) || isOnlyTours(a) || a["__hasMiles"] !== "yes",
  },
  {
    id: "connections_pref",
    label: "Conexões",
    prompt: "E sobre conexões?",
    type: "single",
    options: ["Só voo direto", "Aceito 1 conexão", "Aceito várias se for mais barato"],
    skip: (a) => skipDetails(a) || isOnlyTours(a),
  },
  {
    id: "accommodation_type",
    label: "Hospedagem",
    prompt: "Que tipo de hospedagem combina mais com você?",
    type: "single",
    options: ["Hotel", "Resort", "Apartamento/Airbnb", "Pousada boutique", "Hostel"],
    skip: (a) => skipDetails(a) || isOnlyTours(a),
  },
  {
    id: "travel_pace",
    label: "Ritmo",
    prompt: "Qual ritmo você prefere no dia a dia?",
    type: "single",
    options: ["Relaxado", "Moderado", "Intenso"],
    skip: skipDetails,
  },
  {
    id: "dietary_restrictions",
    label: "Restrições alimentares",
    prompt: "Alguma restrição alimentar que eu deva considerar?",
    type: "multi",
    options: ["Vegetariano", "Vegano", "Sem Glúten", "Sem Lactose", "Halal", "Kosher", "Nenhuma"],
    skip: skipDetails,
  },
  {
    id: "special_requests",
    label: "Pedidos especiais",
    prompt: "Por último: tem algum pedido especial ou ocasião para celebrar?",
    type: "text",
    placeholder: "Escreva aqui (ou escolha uma sugestão)",
    suggestions: [
      "Lua de mel",
      "Aniversário",
      "Viagem com crianças",
      "Acessibilidade necessária",
      "Viagem de trabalho",
      "Nada especial",
    ],
    skip: skipDetails,
  },
];

// Opção "exclusiva" dentro de uma pergunta de múltipla escolha: marcá-la
// desmarca todo o resto (e vice-versa). Hoje só "Nenhuma" em restrições
// alimentares precisa disso — sem essa regra dava pra selecionar "Vegano" e
// "Nenhuma" ao mesmo tempo, mandando pra Luna um perfil contraditório.
const EXCLUSIVE_OPTIONS: Record<string, string> = {
  dietary_restrictions: "Nenhuma",
};

export function exclusiveOptionFor(questionId: string): string | undefined {
  return EXCLUSIVE_OPTIONS[questionId];
}

export function toggleMultiOption(
  questionId: string,
  selected: string[],
  option: string,
): string[] {
  const exclusive = exclusiveOptionFor(questionId);
  if (!exclusive) {
    return selected.includes(option)
      ? selected.filter((item) => item !== option)
      : [...selected, option];
  }

  if (option === exclusive) {
    return selected.includes(exclusive) ? [] : [exclusive];
  }

  const withoutExclusive = selected.filter((item) => item !== exclusive);
  return withoutExclusive.includes(option)
    ? withoutExclusive.filter((item) => item !== option)
    : [...withoutExclusive, option];
}

export function visibleQuestions(answers: Answers): IntakeQuestion[] {
  return INTAKE_QUESTIONS.filter((q) => !q.skip?.(answers));
}

// Quanto do questionário já foi respondido (0 a 100). O número de perguntas
// muda conforme as respostas; por isso a tela mostra só a barra e uma frase, e
// não "1 de 10" que depois virava "8 de 13".
export function intakeProgress(answers: Answers): number {
  const assumed: Answers = {
    service_type: "Viagem Completa",
    details_choice: DETAILS_SKIP,
    ...answers,
  };
  const visible = visibleQuestions(assumed);
  const answered = visible.filter((q) => answers[q.id] !== undefined).length;
  return visible.length ? Math.round((answered / visible.length) * 100) : 0;
}

export function progressLabel(percent: number): string {
  if (percent < 30) return "Começando pelo essencial";
  if (percent < 70) return "Estamos na metade";
  return "Falta pouco";
}

export function nextQuestionIndex(answers: Answers, from: number): number {
  for (let i = from; i < INTAKE_QUESTIONS.length; i++) {
    const q = INTAKE_QUESTIONS[i]!;
    if (!q.skip?.(answers)) return i;
  }
  return INTAKE_QUESTIONS.length;
}

// Espelha nextQuestionIndex, mas andando pra trás — usado pelo botão
// "Voltar" do intake pra achar a pergunta visível anterior (pulando as que
// estão escondidas pelas respostas atuais), em vez de simplesmente decrementar
// o índice em 1 (que poderia cair numa pergunta que não deveria aparecer).
export function previousQuestionIndex(answers: Answers, from: number): number {
  for (let i = Math.min(from, INTAKE_QUESTIONS.length - 1); i >= 0; i--) {
    const q = INTAKE_QUESTIONS[i]!;
    if (!q.skip?.(answers)) return i;
  }
  return 0;
}

export function formatAnswer(value: string | string[] | undefined): string {
  if (!value) return "Não informado";
  return Array.isArray(value) ? value.join(", ") : value;
}

export function profileSummary(answers: Answers, milesPrograms: MilesProgram[] = []): string {
  const lines = INTAKE_QUESTIONS.filter(
    (q) => q.id !== "details_choice" && answers[q.id] !== undefined,
  ).map((q) => `- ${q.label}: ${formatAnswer(answers[q.id])}`);

  // Só entra no resumo se a pessoa topou usar milhas nessa viagem — evita
  // mandar pra Luna um dado que ela nem vai usar quando a resposta foi
  // "prefiro comprar passagem" ou "tanto faz".
  if (answers["usar_milhas"] === "Sim, considere minhas milhas" && milesPrograms.length > 0) {
    const milesLine = milesPrograms
      .map((m) => (m.notes ? `${m.program} (${m.notes})` : m.program))
      .join(", ");
    lines.push(`- Milhas disponíveis: ${milesLine}`);
  }

  // Quem pulou os detalhes no questionario espera que a Luna pergunte o que
  // faltar (voo, hospedagem, ritmo, restricoes) ao longo da conversa.
  if (answers["details_choice"] === DETAILS_SKIP) {
    lines.push(
      "- Detalhes de voo, hospedagem, ritmo e restrições: ainda não respondi, pode me perguntar o que precisar durante o planejamento.",
    );
  }

  return [
    "Aqui está o meu perfil de viagem:",
    ...lines,
    "",
    "Pode começar o planejamento comigo, uma etapa de cada vez.",
  ].join("\n");
}
