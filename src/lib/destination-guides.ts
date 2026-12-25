import { decorateAffiliateUrl } from "@/lib/affiliates";
import type { SkinId } from "@/lib/luna-skins";

export type DestinationPartnerLink = {
  label: string;
  category: string;
  rawUrl: string;
};

export type DestinationGuide = {
  slug: string;
  title: string;
  region: string;
  continentFilter: "Brasil" | "Europa" | "Ásia" | "América do Sul";
  chatQuery: string;
  skin: SkinId;
  tagline: string;
  intro: string;
  bestSeason: string;
  idealDuration: string;
  estimatedDailyBrl: string;
  idealBases: string[];
  sampleDays: Array<{ day: string; title: string; summary: string }>;
  conciergeSecrets: string[];
  partnerLinks: DestinationPartnerLink[];
  /** Referência de preço de pacote de agência para o mesmo roteiro, para comparar com o montado pela Luna. */
  packageReference?: string;
};

export const DESTINATION_GUIDES: DestinationGuide[] = [
  {
    slug: "costa-amalfitana-e-capri",
    title: "Costa Amalfitana e Capri",
    region: "Itália · Mediterrâneo",
    continentFilter: "Europa",
    chatQuery: "Costa Amalfitana e Capri, Itália",
    skin: "luxo",
    tagline:
      "Vilarejos verticais sobre o mar Tirreno, travessias de barco e terraços perfumados por limoeiros.",
    intro:
      "A Costa Amalfitana recompensa quem troca a pressa do carro alugado pela fluidez dos ferries costeiros. Combinando uma base bem escolhida entre Positano, Amalfi ou Ravello com travessias estratégicas para Capri, a viagem flui leve e inesquecível.",
    bestSeason: "Maio, junho e setembro (mar morno e vilas respiráveis)",
    idealDuration: "6 a 8 dias",
    estimatedDailyBrl: "R$ 1.400 a R$ 2.800 por pessoa/dia",
    idealBases: [
      "Positano: charme cênico e acesso direto aos barcos para Capri e Laurito",
      "Amalfi: excelente hub de ferries e caminhadas planas no centro histórico",
      "Ravello: refúgio silencioso no alto da montanha com as vistas mais poéticas",
    ],
    sampleDays: [
      {
        day: "Dias 1 e 2",
        title: "Chegada via Nápoles e pôr do sol em Positano",
        summary:
          "Trem rápido de Roma a Nápoles, transfer ou ferry até Positano, caminhada leve pela Spiaggia Grande e jantar com vista para as luzes da encosta.",
      },
      {
        day: "Dias 3 e 4",
        title: "Amalfi histórica e os jardins suspensos de Ravello",
        summary:
          "Visita ao Duomo di Sant'Andrea pela manhã, almoço artesanal em Atrani e tarde nos jardins de Villa Rufolo e Villa Cimbrone.",
      },
      {
        day: "Dias 5 e 6",
        title: "Capri além do óbvio: Anacapri e volta à ilha de barco",
        summary:
          "Teleférico do Monte Solaro em Anacapri, passeio marítimo pelos Faraglioni e fim de tarde tranquilo na Piazzetta após a saída dos barcos de bate-volta.",
      },
    ],
    conciergeSecrets: [
      "Evite dirigir na estrada SS163 no verão: estacionamentos são raros e caros; ferries conectam Positano, Amalfi, Salerno e Capri com vista espetacular.",
      "Se fizer conexão em Nápoles, guarde as malas por algumas horas perto da estação central para provar uma pizza napolitana clássica sem peso.",
      "Reserve restaurantes com terraço panorâmico de 3 a 4 semanas antes nas viagens entre maio e setembro.",
    ],
    partnerLinks: [
      {
        label: "Hotéis de charme em Positano e Amalfi",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Positano%2C%20Italia&selected_currency=BRL",
      },
      {
        label: "Vilas e apartamentos com vista na Costa Amalfitana",
        category: "Casas",
        rawUrl: "https://www.vrbo.com/pt-br/search?destination=Positano",
      },
      {
        label: "Passeios de barco para Capri e costa",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Passeio%20barco%20Capri%2C%20Positano",
      },
      {
        label: "Ferries entre Nápoles, Positano, Amalfi e Capri",
        category: "Ferry",
        rawUrl: "https://www.ferryhopper.com/pt/",
      },
      {
        label: "eSIM Itália para mapas e horários de barco",
        category: "Internet",
        rawUrl: "https://www.airalo.com/pt-br/italy-esim",
      },
      {
        label: "Guarda-volumes em Nápoles e Roma",
        category: "Bagagem",
        rawUrl: "https://radicalstorage.com/pt",
      },
    ],
  },
  {
    slug: "lisboa-sintra-e-porto",
    title: "Lisboa, Sintra e Porto",
    region: "Portugal · Europa",
    continentFilter: "Europa",
    chatQuery: "Lisboa, Sintra e Porto, Portugal",
    skin: "aeromoca",
    tagline:
      "Luz dourada no Tejo, palácios entre a serra e o Atlântico e adegas centenárias às margens do Douro.",
    intro:
      "Portugal é um convite para viajar sem pressa: bairros históricos cheios de cafés tradicionais, deslocamento confortável de trem entre Lisboa e o Porto e uma mesa generosa que acolhe casais, famílias e viajantes solo.",
    bestSeason: "Abril a junho e setembro a outubro",
    idealDuration: "7 a 10 dias",
    estimatedDailyBrl: "R$ 900 a R$ 1.850 por pessoa/dia",
    idealBases: [
      "Chiado e Príncipe Real (Lisboa): elegantes, centrais e cheios de restaurantes autorais",
      "Baixa (Lisboa): prática e mais plana para quem viaja em família",
      "Ribeira ou Baixa do Porto: perto das pontes, livrarias e caves de Vila Nova de Gaia",
    ],
    sampleDays: [
      {
        day: "Dias 1 a 3",
        title: "Lisboa entre miradouros, Belém e Alfama",
        summary:
          "Manhã pelos miradouros de São Pedro de Alcântara e Santa Luzia, Mosteiro dos Jerónimos com ingresso sem fila e jantar intimista no Príncipe Real.",
      },
      {
        day: "Dia 4",
        title: "Sintra e costa de Cascais no horário certo",
        summary:
          "Quinta da Regaleira logo na abertura para evitar filas, almoço na vila histórica e fim de tarde contemplando o mar em Cascais.",
      },
      {
        day: "Dias 5 a 8",
        title: "Trem Alfa Pendular para o Porto e Vale do Douro",
        summary:
          "Chegada à Estação de São Bento, travessia a pé pela Ponte Luís I para degustação em Gaia e um dia inteiro entre quintas vinícolas do Douro.",
      },
    ],
    conciergeSecrets: [
      "Compre ingressos dos palácios de Sintra e do Mosteiro dos Jerónimos com horário marcado para não perder manhãs inteiras na fila.",
      "Para explorar Lisboa com conforto, use sapatos com solado aderente: a calçada portuguesa polida fica escorregadia nas ladeiras.",
      "No último dia, se o voo de volta ao Brasil for noturno, deixe as malas em um guarda-volumes na Baixa ou em São Bento e aproveite o último almoço livre.",
    ],
    partnerLinks: [
      {
        label: "Hotéis boutique em Lisboa e no Porto",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Chiado%2C%20Lisboa&selected_currency=BRL",
      },
      {
        label: "Passeio pelo Vale do Douro com degustação",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Vale%20do%20Douro%2C%20Porto",
      },
      {
        label: "Ingressos sem fila para monumentos e museus",
        category: "Museus",
        rawUrl: "https://www.tiqets.com/pt/",
      },
      {
        label: "Voos Brasil -> Portugal",
        category: "Voos",
        rawUrl: "https://www.kayak.com.br/flights",
      },
      {
        label: "Seguro viagem Europa (Espaço Schengen)",
        category: "Seguro",
        rawUrl: "https://www.seguroviagem.srv.br/",
      },
      {
        label: "Transfer receptivo nos aeroportos de Lisboa e Porto",
        category: "Transfer",
        rawUrl: "https://www.welcomepickups.com/",
      },
    ],
  },
  {
    slug: "sao-miguel-dos-milagres",
    title: "São Miguel dos Milagres",
    region: "Alagoas · Brasil de Charme",
    continentFilter: "Brasil",
    chatQuery: "São Miguel dos Milagres, Alagoas",
    skin: "praia",
    tagline:
      "Rota Ecológica preservada, mar morno protegido por recifes e pousadas pé na areia entre coqueirais.",
    intro:
      "Longe de grandes prédios e multidões, a Rota Ecológica dos Milagres é um dos refúgios mais serenos do litoral brasileiro. O segredo de um roteiro memorável aqui é sincronizar cada dia com a tábua de marés.",
    bestSeason: "Setembro a março (dias ensolarados e águas cristalinas)",
    idealDuration: "5 a 6 dias",
    estimatedDailyBrl: "R$ 650 a R$ 1.600 por pessoa/dia",
    idealBases: [
      "Praia do Toque: reúne algumas das pousadas e restaurantes mais charmosos da rota",
      "Praia do Patacho (Porto de Pedras): faixa de areia quase deserta e piscinas naturais lindíssimas",
      "Praia do Marceneiro: prática para quem busca estrutura de beach club e capela à beira-mar",
    ],
    sampleDays: [
      {
        day: "Dias 1 e 2",
        title: "Chegada por Maceió e piscinas naturais na maré baixa",
        summary:
          "Subida tranquila pelo litoral norte alagoano, descanso na rede sob os coqueiros e saída de jangada no horário exato da maré seca.",
      },
      {
        day: "Dias 3 e 4",
        title: "Praia do Patacho, bicicleta na areia e Rio Tatuamunha",
        summary:
          "Manhã caminhando pelos bancos de areia do Patacho e visita guiada ao projeto comunitário de observação do peixe-boi marinho.",
      },
      {
        day: "Dia 5",
        title: "Túnel Verde, Mirante do Alto e jantar à luz de velas",
        summary:
          "Passeio de buggy pelas praias vizinhas até Porto de Pedras e fechamento em restaurante de cozinha alagoana autoral.",
      },
    ],
    conciergeSecrets: [
      "Consulte sempre as semanas de lua cheia ou lua nova (maré de sizígia, entre 0.0 e 0.3): é quando as piscinas naturais viram verdadeiros aquários.",
      "Alugar carro no aeroporto de Maceió dá total liberdade para jantar em praias diferentes da Rota Ecológica à noite.",
      "Reserve os restaurantes intimistas das pousadas com antecedência, pois muitos atendem poucas mesas por noite.",
    ],
    partnerLinks: [
      {
        label: "Pousadas pé na areia em Milagres e Patacho",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Sao%20Miguel%20dos%20Milagres&selected_currency=BRL",
      },
      {
        label: "Casas de praia para famílias e amigos na Rota Ecológica",
        category: "Casas",
        rawUrl: "https://www.vrbo.com/pt-br/search?destination=Sao%20Miguel%20dos%20Milagres",
      },
      {
        label: "Voos para Maceió (MCZ)",
        category: "Voos",
        rawUrl: "https://www.kayak.com.br/flights",
      },
      {
        label: "Aluguel de carro no Aeroporto de Maceió",
        category: "Carros",
        rawUrl: "https://www.kayak.com.br/cars",
      },
      {
        label: "Seguro viagem nacional para esportes e bagagem",
        category: "Seguro",
        rawUrl: "https://www.seguroviagem.srv.br/",
      },
    ],
  },
  {
    slug: "milos-e-santorini",
    title: "Milos e Santorini",
    region: "Ilhas Gregas · Egeu",
    continentFilter: "Europa",
    chatQuery: "Milos e Santorini, Grécia",
    skin: "resort",
    tagline:
      "A dupla perfeita nas Cíclades: as enseadas lunares de Milos combinadas ao pôr do sol icônico da caldeira.",
    intro:
      "Unir Milos e Santorini equilibra autenticidade e contemplação. Enquanto Santorini encanta pela arquitetura suspensa sobre a cratera vulcânica, Milos entrega mais de 70 praias esculpidas em rocha branca e águas azul-turquesa.",
    bestSeason: "Final de maio, junho e setembro",
    idealDuration: "8 a 10 dias (com 1 ou 2 noites em Atenas)",
    estimatedDailyBrl: "R$ 1.350 a R$ 2.900 por pessoa/dia",
    idealBases: [
      "Pollonia ou Adamas (Milos): vilas charmosas à beira-mar com ótimas tavernas e saída de barcos",
      "Imerovigli (Santorini): a vista mais alta da caldeira com muito mais paz que o miolo de Oia",
      "Plaka ou Koukaki (Atenas): excelente conexão para a Acrópole e o porto de Pireu",
    ],
    sampleDays: [
      {
        day: "Dias 1 a 4",
        title: "Milos: Sarakiniko, Klima e veleiro por Kleftiko",
        summary:
          "Amanhecer nas rochas brancas de Sarakiniko, vila colorida de pescadores em Klima e dia inteiro navegando pelas cavernas marinhas de Kleftiko.",
      },
      {
        day: "Dias 5 a 7",
        title: "Ferry rápido para Santorini e trilha Fira -> Oia",
        summary:
          "Caminhada panorâmica pela borda da caldeira cedo pela manhã, degustação de vinhos vulcânicos Assyrtiko e jantar voltado para o Egeu.",
      },
      {
        day: "Dias 8 e 9",
        title: "Fechamento clássico em Atenas",
        summary:
          "Retorno à capital grega com margem segura antes do voo internacional, visita à Acrópole no fim de tarde e terraços em Plaka.",
      },
    ],
    conciergeSecrets: [
      "Sempre volte das ilhas para Atenas pelo menos 1 dia antes do seu voo de retorno ao Brasil, prevenindo imprevistos de vento nos ferries.",
      "Em Milos, o passeio de catamarã ou veleiro até Kleftiko é imperdível, pois as enseadas mais bonitas da ilha só são acessíveis pelo mar.",
      "Prefira hospedagens em Imerovigli ou Firostefani em Santorini se quiser vista aberta da caldeira sem multidões na porta do quarto.",
    ],
    partnerLinks: [
      {
        label: "Hotéis com vista em Santorini e Milos",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Imerovigli%2C%20Santorini&selected_currency=BRL",
      },
      {
        label: "Ferries entre Atenas (Pireu), Milos e Santorini",
        category: "Ferry",
        rawUrl: "https://www.ferryhopper.com/pt/",
      },
      {
        label: "Cruzeiros de catamarã em Kleftiko e na caldeira",
        category: "Passeios",
        rawUrl: "https://www.viator.com/pt-BR/searchResults/all?text=Kleftiko%2C%20Milos",
      },
      {
        label: "eSIM Grécia para navegação nas ilhas",
        category: "Internet",
        rawUrl: "https://www.airalo.com/pt-br/greece-esim",
      },
      {
        label: "Transfer do porto e aeroporto em Atenas e Santorini",
        category: "Transfer",
        rawUrl: "https://www.welcomepickups.com/",
      },
    ],
  },
  {
    slug: "kyoto-e-toquio",
    title: "Kyoto e Tóquio",
    region: "Japão · Ásia Milenar e Contemporânea",
    continentFilter: "Ásia",
    chatQuery: "Tóquio e Kyoto, Japão",
    skin: "mochileira",
    tagline:
      "Santuários envoltos em cedros, casas de chá silenciosas e a energia futurista da metrópole mais precisa do mundo.",
    intro:
      "Viajar ao Japão fica surpreendentemente fluido quando os dias são agrupados por zonas de metrô e o envio de bagagens entre hotéis trabalha a seu favor. Em 10 a 14 dias, você vive o melhor do contraste entre Tóquio e Kyoto.",
    bestSeason: "Março a maio (primavera) e outubro a novembro (folhagens de outono)",
    idealDuration: "10 a 14 dias",
    estimatedDailyBrl: "R$ 1.150 a R$ 2.300 por pessoa/dia",
    idealBases: [
      "Ginza ou Shinjuku/Shibuya (Tóquio): linhas diretas para toda a cidade e ótimos cafés",
      "Higashiyama ou Downtown Kawaramachi (Kyoto): caminhadas noturnas a pé até Gion e Pontocho",
      "1 noite em Hakone ou Miyajima: pausa inesquecível em ryokan com águas termais (onsen)",
    ],
    sampleDays: [
      {
        day: "Dias 1 a 5",
        title: "Tóquio: Asakusa, Meiji Jingu, Shibuya e arte digital",
        summary:
          "Roteiro setorizado unindo jardins imperiais, arquitetura em Omotesando, mirantes noturnos e experiências imersivas como o teamLab.",
      },
      {
        day: "Dias 6 a 10",
        title: "Trem-bala para Kyoto: templos ao amanhecer e cerimônia do chá",
        summary:
          "Fushimi Inari e Arashiyama cedo pela manhã, passeio pelo Caminho da Filosofia, Mercado Nishiki e becos históricos de Ninenzaka.",
      },
      {
        day: "Dias 11 e 12",
        title: "Bate-volta a Nara ou Uji e retorno",
        summary:
          "Encontro com os cervos do Parque de Nara e o grande templo Todai-ji, além das casas centenárias de matcha em Uji.",
      },
    ],
    conciergeSecrets: [
      "Use o serviço Takkyubin na recepção do hotel para enviar malas grandes de Tóquio a Kyoto por cerca de R$ 90 a R$ 130 e embarque no Shinkansen apenas com mochila leve.",
      "No trem-bala de Tóquio para Kyoto, escolha o assento E (janela à direita) em dias limpos para admirar o Monte Fuji.",
      "Atrações disputadas do Japão abrem reservas exatamente 30 a 60 dias antes: garanta seus ingressos na Klook assim que fechar as datas.",
    ],
    partnerLinks: [
      {
        label: "Passes de trem, teamLab, Disney Tokyo e experiências na Ásia",
        category: "Ásia e Parques",
        rawUrl: "https://www.klook.com/pt-BR/",
      },
      {
        label: "Hotéis e ryokans em Tóquio e Kyoto",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Kyoto%2C%20Japao&selected_currency=BRL",
      },
      {
        label: "Tours culturais guiados em Kyoto e Tóquio",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Kyoto%20tour",
      },
      {
        label: "eSIM Japão para Google Maps e tradutor em tempo real",
        category: "Internet",
        rawUrl: "https://www.airalo.com/pt-br/japan-esim",
      },
      {
        label: "Guarda-volumes nas estações de Tóquio e Kyoto",
        category: "Bagagem",
        rawUrl: "https://go.bounce.com/LUNACONCIERGE3690996",
      },
    ],
  },
  {
    slug: "mendoza-e-cordilheira",
    title: "Mendoza e Cordilheira",
    region: "Argentina · América do Sul",
    continentFilter: "América do Sul",
    chatQuery: "Mendoza, Argentina",
    skin: "pet",
    tagline: "Almoços harmonizados ao ar livre com os picos nevados dos Andes como pano de fundo.",
    intro:
      "A poucas horas de voo do Brasil, Mendoza entrega uma das experiências enogastronômicas mais cênicas do mundo. Dividir os dias por sub-região vitivinícola (Luján de Cuyo, Maipú e Vale de Uco) é a chave para aproveitar sem longos deslocamentos diários.",
    bestSeason: "Março a maio (vindima e outono dourado) e setembro a novembro",
    idealDuration: "4 a 6 dias",
    estimatedDailyBrl: "R$ 780 a R$ 1.750 por pessoa/dia",
    idealBases: [
      "Arredores da Plaza Independencia / Parque San Martín: arborizado, caminhável e ótimo para jantar à noite",
      "Chacras de Coria (Luján de Cuyo): clima de vilarejo charmoso cercado por bodegas históricas",
      "Vale de Uco: lodges arquitetônicos entre os vinhedos de altitude mais premiados",
    ],
    sampleDays: [
      {
        day: "Dias 1 e 2",
        title: "Centro arborizado e bodegas clássicas de Luján de Cuyo",
        summary:
          "Chegada leve com passeio pelo Parque General San Martín e segundo dia dedicado a duas degustações e um almoço harmonizado em Luján de Cuyo.",
      },
      {
        day: "Dias 3 e 4",
        title: "Imersão no Vale de Uco aos pés da Cordilheira",
        summary:
          "Vinícolas de arquitetura contemporânea em Tupungato e Gualtallary, com vista frontal para os Andes nevados.",
      },
      {
        day: "Dia 5",
        title: "Alta Montanha, Potrerillos e azeites artesanais",
        summary:
          "Estrada cênica pelos lagos azul-turquesa de Potrerillos até o mirante do Aconcágua, ou manhã em olivícolas premiadas de Maipú.",
      },
    ],
    conciergeSecrets: [
      "Limite o roteiro a no máximo 2 vinícolas + 1 almoço harmonizado por dia: os menus têm várias etapas e merecem tempo à mesa.",
      "Contrate motorista privativo ou tour em grupo pequeno nos dias de degustação, já que a tolerância para álcool ao volante em Mendoza é muito rigorosa.",
      "As bodegas mais concorridas do Vale de Uco abrem agenda de 30 a 60 dias antes: garanta os almoços primeiro e encaixe as degustações ao redor.",
    ],
    partnerLinks: [
      {
        label: "Hotéis boutique e wine lodges em Mendoza",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Mendoza%2C%20Argentina&selected_currency=BRL",
      },
      {
        label: "Tours de vinícolas e Alta Montanha em Mendoza",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Vinicolas%20Vale%20de%20Uco%2C%20Mendoza",
      },
      {
        label: "Voos Brasil -> Mendoza (MDZ)",
        category: "Voos",
        rawUrl: "https://www.kayak.com.br/flights",
      },
      {
        label: "Transfer do Aeroporto de Mendoza ao hotel",
        category: "Transfer",
        rawUrl: "https://www.kiwitaxi.com/",
      },
      {
        label: "Seguro viagem América do Sul",
        category: "Seguro",
        rawUrl: "https://www.seguroviagem.srv.br/",
      },
    ],
  },
  {
    slug: "leste-europeu-de-trem",
    title: "Leste Europeu de trem",
    region: "Alemanha, Tchéquia, Áustria e Hungria · Europa Central",
    continentFilter: "Europa",
    chatQuery: "Berlim, Praga, Viena e Budapeste de trem, Europa",
    skin: "mochileira",
    tagline:
      "Quatro capitais imperiais ligadas por trilhos, com a chegada sempre no centro da cidade.",
    intro:
      "Berlim, Praga, Viena e Budapeste ficam a poucas horas de trem umas das outras, e a estação costuma ser no coração de cada cidade. Isso dispensa carro alugado e aeroporto no meio do caminho. O roteiro rende mais em ritmo moderado, com duas ou três noites em cada capital.",
    bestSeason: "Abril a junho e setembro e outubro (clima ameno e menos lotação)",
    idealDuration: "10 a 12 dias",
    estimatedDailyBrl: "R$ 700 a R$ 1.600 por pessoa/dia, sem contar o voo",
    idealBases: [
      "Berlim: bairros de Mitte e Kreuzberg, com metrô direto para os principais museus",
      "Praga: Cidade Velha ou Malá Strana, para fazer tudo a pé",
      "Viena: perto do Ring, com bondes e metrô cobrindo os palácios e cafés",
      "Budapeste: lado de Pest, perto do Danúbio, com os banhos termais a poucos minutos",
    ],
    sampleDays: [
      {
        day: "Dias 1 a 3",
        title: "Berlim: história viva e vida cultural",
        summary:
          "Portão de Brandemburgo, Memorial do Holocausto, East Side Gallery e a Ilha dos Museus. Termine um dia em um biergarten e reserve outro para Potsdam.",
      },
      {
        day: "Dias 4 a 6",
        title: "Praga: cidade de contos e pontes",
        summary:
          "Trem de Berlim a Praga com paisagem do vale do Elba. Castelo de Praga, Ponte Carlos ao amanhecer, Praça da Cidade Velha e cervejarias tradicionais.",
      },
      {
        day: "Dias 7 a 9",
        title: "Viena: palácios, música e cafés",
        summary:
          "Schönbrunn, a Ópera, o centro histórico e uma tarde longa em um café tradicional. Se sobrar tempo, um passeio de dia pelo vale do Danúbio.",
      },
      {
        day: "Dias 10 a 12",
        title: "Budapeste: o Danúbio e os banhos termais",
        summary:
          "Trem curto de Viena a Budapeste. Parlamento, Bastião dos Pescadores, um banho termal e um cruzeiro noturno pelo rio iluminado.",
      },
    ],
    conciergeSecrets: [
      "Compare o passe de trem com bilhetes avulsos antes de comprar: em trechos curtos e reservados cedo, o bilhete avulso costuma sair mais barato.",
      "Compre os trechos de trem com antecedência de algumas semanas. Os preços sobem perto da data e os horários mais cômodos esgotam.",
      "Faça o voo de ida por uma cidade e a volta por outra (open jaw), por exemplo entrar por Berlim e sair de Budapeste. Isso evita voltar no mesmo trajeto.",
      "Em Berlim, Praga e Budapeste, vale levar um pouco de moeda local para lugares que não aceitam cartão.",
    ],
    partnerLinks: [
      {
        label: "Hotéis em Berlim, Praga, Viena e Budapeste",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Praga%2C%20Rep%C3%BAblica%20Tcheca&selected_currency=BRL",
      },
      {
        label: "Trens entre as capitais",
        category: "Trem",
        rawUrl: "https://www.omio.com.br/",
      },
      {
        label: "Passeios em Praga e Viena",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Praga",
      },
      {
        label: "Voos Brasil para Berlim ou Budapeste",
        category: "Voos",
        rawUrl: "https://www.kayak.com.br/flights",
      },
      {
        label: "Seguro viagem Europa",
        category: "Seguro",
        rawUrl: "https://www.seguroviagem.srv.br/",
      },
    ],
    packageReference:
      "Pacotes de agência com voo, hotéis, trens e seguro para um roteiro parecido, de 12 dias, partem de cerca de R$ 12.990 por pessoa em quarto duplo (referência de dezembro de 2026, sujeita a mudança). Monte o seu com a Luna e compare.",
  },
  {
    slug: "italia-classica-de-trem",
    title: "Itália clássica de trem",
    region: "Itália · Roma, Florença e Veneza",
    continentFilter: "Europa",
    chatQuery: "Roma, Florença e Veneza de trem, Itália",
    skin: "luxo",
    tagline: "Os três grandes clássicos italianos ligados por trens rápidos de centro a centro.",
    intro:
      "Roma, Florença e Veneza formam o primeiro roteiro ideal para quem nunca foi à Itália. Os trens de alta velocidade ligam as três cidades em poucas horas e deixam você já no centro histórico, sem depender de carro.",
    bestSeason: "Abril, maio, setembro e outubro (menos calor e filas menores)",
    idealDuration: "8 a 10 dias",
    estimatedDailyBrl: "R$ 900 a R$ 2.000 por pessoa/dia, sem contar o voo",
    idealBases: [
      "Roma: perto de Monti ou Trastevere, com boa oferta de restaurantes a pé",
      "Florença: centro histórico, perto do Duomo, para ir a pé a quase tudo",
      "Veneza: ficar em Veneza costuma ser mais caro, mas poupa horas de deslocamento",
    ],
    sampleDays: [
      {
        day: "Dias 1 a 4",
        title: "Roma: da Antiguidade ao barroco",
        summary:
          "Coliseu e Fórum com entrada reservada, Vaticano em outro dia e uma tarde livre entre a Fontana di Trevi, o Panteão e a Piazza Navona.",
      },
      {
        day: "Dias 5 a 7",
        title: "Florença: Renascimento e a Toscana",
        summary:
          "Galeria Uffizi, Duomo e Ponte Vecchio, com um bate-volta a Siena ou a uma vinícola do Chianti.",
      },
      {
        day: "Dias 8 a 10",
        title: "Veneza: canais, ilhas e a vida lenta",
        summary:
          "Praça San Marco logo cedo, passeio pelos bairros mais calmos e um dia nas ilhas de Murano e Burano.",
      },
    ],
    conciergeSecrets: [
      "Reserve com antecedência o Coliseu, o Vaticano e a Uffizi. Em alta temporada os horários esgotam semanas antes.",
      "Vá a Veneza fora do horário dos grupos de cruzeiro: o começo da manhã e o fim da tarde são muito mais tranquilos.",
      "Confira se o hotel cobra taxa de turismo por noite. Em cidades italianas ela é paga no local e varia por categoria.",
    ],
    partnerLinks: [
      {
        label: "Hotéis em Roma, Florença e Veneza",
        category: "Hospedagem",
        rawUrl:
          "https://www.booking.com/searchresults.pt-br.html?ss=Floren%C3%A7a%2C%20It%C3%A1lia&selected_currency=BRL",
      },
      {
        label: "Trens entre as cidades",
        category: "Trem",
        rawUrl: "https://www.omio.com.br/",
      },
      {
        label: "Ingressos e tours em Roma",
        category: "Passeios",
        rawUrl: "https://www.getyourguide.com/pt-br/s/?q=Roma",
      },
      {
        label: "Voos Brasil para Roma",
        category: "Voos",
        rawUrl: "https://www.kayak.com.br/flights",
      },
      {
        label: "Seguro viagem Europa",
        category: "Seguro",
        rawUrl: "https://www.seguroviagem.srv.br/",
      },
    ],
  },
];

export function getDestinationGuideBySlug(slug: string): DestinationGuide | undefined {
  return DESTINATION_GUIDES.find((g) => g.slug === slug);
}

export function resolvePartnerLinks(
  links: DestinationPartnerLink[],
): Array<{ label: string; category: string; url: string }> {
  return links.map((item) => ({
    label: item.label,
    category: item.category,
    url: decorateAffiliateUrl(item.rawUrl),
  }));
}
