// Alguns botões mandam para a Luna instruções longas ("no formato final, com
// todas as seções..."). Ela precisa delas, mas a pessoa não deve ver isso como
// se tivesse escrito. Aqui o texto guardado vira uma fala natural na tela.
export function displayUserMessage(content: string): string {
  const swipe = /^Escolhi estas atrações deslizando[^:]*:\s*([\s\S]+?)\.\s+Monte AGORA/.exec(
    content,
  );
  if (swipe) {
    const places = swipe[1]!.split(";").map((p) => (p.split(",")[0] ?? p).trim());
    return `Escolhi estas atrações: ${places.join(", ")}.`;
  }
  if (content.startsWith("Pode decidir o que faltar e montar meu roteiro completo agora.")) {
    return "Pode montar meu roteiro completo agora.";
  }
  if (content.startsWith("Monte agora o roteiro completo no formato final")) {
    return "Pode gerar o roteiro de novo?";
  }
  const upsell = /^(Quero também [\s\S]+? para esses passeios\.) Pergunte só/.exec(content);
  if (upsell) return upsell[1]!;
  return content;
}
