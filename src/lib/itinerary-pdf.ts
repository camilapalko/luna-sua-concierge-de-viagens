import emblemaUrl from "@/assets/luna/emblema-luna.png";
import type { Itinerary } from "@/lib/itinerary";
import { extractLinks } from "@/lib/itinerary";

// Guia de Bolso Editorial da Luna em PDF (offline-ready):
// Usa a paleta oficial do Brand Book:
// - Navy Noturno:  #1A2240 (26, 34, 64)
// - Serenity Blue: #4A819A (74, 129, 154)
// - Dourado:       #C9A84C (201, 168, 76)
// - Bege Creme:    #F9F5EF (249, 245, 239)
// - Lavanda:       #E6E6FA (230, 230, 250)
// E incorpora o emblema oficial completo (lua + montanha + estrelas).

function mdToPlain(text: string): string {
  return text
    .replace(/\s*\{\{\s*LOCAL\s*:[^}]*\}\}/gi, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(emblemaUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

type PdfCursor = { y: number };

const PAGE_MARGIN = 44;
const HEADER_SAFE_TOP = 50;
const FOOTER_SAFE_BOTTOM = 54;
const LINE_HEIGHT = 14.5;

const NAVY = [26, 34, 64] as const;
const SERENITY = [74, 129, 154] as const;
const GOLD = [201, 168, 76] as const;
const CREAM = [249, 245, 239] as const;
const TEXT_DARK = [34, 40, 58] as const;
const TEXT_MUTED = [108, 116, 134] as const;

export async function downloadItineraryPdf(itinerary: Itinerary, destination: string) {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([import("jspdf"), loadLogoDataUrl()]);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - PAGE_MARGIN * 2;
  const cursor: PdfCursor = { y: HEADER_SAFE_TOP };

  function paintPageBackdrop() {
    // Fundo editorial muito sutil no topo de páginas internas
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.6);
    doc.line(PAGE_MARGIN, 28, pageWidth - PAGE_MARGIN, 28);
  }

  function ensureSpace(needed: number) {
    if (cursor.y + needed > pageHeight - FOOTER_SAFE_BOTTOM) {
      doc.addPage();
      paintPageBackdrop();
      cursor.y = HEADER_SAFE_TOP;
    }
  }

  // --- FAIXA EDITORIAL DE CAPA (NAVY NOTURNO + DOURADO + EMBLEMA OFICIAL) ---
  const bannerHeight = 128;
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, bannerHeight, "F");
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(1.6);
  doc.line(0, bannerHeight, pageWidth, bannerHeight);

  let titleX = PAGE_MARGIN;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", PAGE_MARGIN, 30, 54, 54);
      titleX = PAGE_MARGIN + 68;
    } catch {
      titleX = PAGE_MARGIN;
    }
  }

  doc.setFont("times", "italic");
  doc.setFontSize(10.5);
  doc.setTextColor(...GOLD);
  doc.text("Guia personalizado de viagem", titleX, 44);

  doc.setFont("times", "normal");
  doc.setFontSize(22);
  doc.setTextColor(...CREAM);
  const destLines = doc.splitTextToSize(destination, pageWidth - titleX - PAGE_MARGIN) as string[];
  doc.text(destLines[0] ?? destination, titleX, 68);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(214, 218, 232);
  const generatedLabel = `Preparado em ${new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })} · Viagens inteligentes, memórias inesquecíveis`;
  doc.text(generatedLabel, titleX, 90);

  cursor.y = bannerHeight + 28;

  function addSectionHeading(title: string) {
    ensureSpace(40);
    cursor.y += 10;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.9);
    doc.line(PAGE_MARGIN, cursor.y, PAGE_MARGIN + 28, cursor.y);
    cursor.y += 16;
    doc.setFont("times", "normal");
    doc.setFontSize(16);
    doc.setTextColor(...NAVY);
    doc.text(title, PAGE_MARGIN, cursor.y);
    cursor.y += 14;
  }

  function addSubheading(text: string) {
    ensureSpace(26);
    cursor.y += 4;
    doc.setFont("times", "italic");
    doc.setFontSize(12.5);
    doc.setTextColor(...SERENITY);
    doc.text(text, PAGE_MARGIN, cursor.y);
    cursor.y += 14;
  }

  function addParagraph(text: string, boxed = false) {
    const cleaned = mdToPlain(text);
    if (!cleaned) return;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const innerWidth = boxed ? maxWidth - 24 : maxWidth;
    const lines = doc.splitTextToSize(cleaned, innerWidth) as string[];

    if (boxed) {
      const boxHeight = lines.length * LINE_HEIGHT + 20;
      if (boxHeight < pageHeight - HEADER_SAFE_TOP - FOOTER_SAFE_BOTTOM) {
        ensureSpace(boxHeight + 8);
        doc.setFillColor(...CREAM);
        doc.setDrawColor(226, 218, 202);
        doc.setLineWidth(0.6);
        doc.roundedRect(PAGE_MARGIN, cursor.y - 8, maxWidth, boxHeight, 6, 6, "FD");
        let y = cursor.y + 6;
        doc.setTextColor(...TEXT_DARK);
        for (const line of lines) {
          doc.text(line, PAGE_MARGIN + 12, y);
          y += LINE_HEIGHT;
        }
        cursor.y += boxHeight + 4;
        return;
      }
    }

    doc.setTextColor(...TEXT_DARK);
    for (const line of lines) {
      ensureSpace(LINE_HEIGHT);
      doc.text(line, PAGE_MARGIN, cursor.y);
      cursor.y += LINE_HEIGHT;
    }
    cursor.y += 6;
  }

  function addBullet(text: string, checkbox = false) {
    const cleaned = mdToPlain(text);
    if (!cleaned) return;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(cleaned, maxWidth - 18) as string[];
    lines.forEach((line, index) => {
      ensureSpace(LINE_HEIGHT);
      if (index === 0) {
        if (checkbox) {
          doc.setDrawColor(...GOLD);
          doc.setLineWidth(0.8);
          doc.roundedRect(PAGE_MARGIN, cursor.y - 8, 8.5, 8.5, 1.5, 1.5, "S");
        } else {
          doc.setFillColor(...GOLD);
          doc.circle(PAGE_MARGIN + 3, cursor.y - 3.5, 2, "F");
        }
      }
      doc.setTextColor(...TEXT_DARK);
      doc.text(line, PAGE_MARGIN + 16, cursor.y);
      cursor.y += LINE_HEIGHT;
    });
    cursor.y += 2;
  }

  function addLinksList(body: string) {
    const links = extractLinks(body);
    if (links.length === 0) return;
    doc.setFontSize(10);
    for (const link of links) {
      ensureSpace(LINE_HEIGHT + 2);
      doc.setFillColor(...GOLD);
      doc.circle(PAGE_MARGIN + 3, cursor.y - 3.5, 1.8, "F");
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...SERENITY);
      doc.textWithLink(`${link.label}  ->  Abrir opção`, PAGE_MARGIN + 14, cursor.y, {
        url: link.url,
      });
      cursor.y += LINE_HEIGHT + 1;
    }
    cursor.y += 4;
  }

  if (itinerary.documentacao) {
    addSectionHeading("Documentação e requisitos");
    addParagraph(itinerary.documentacao, true);
  }

  if (itinerary.hospedagem) {
    addSectionHeading("Hospedagem sugerida");
    addParagraph(itinerary.hospedagem, true);
  }

  if (itinerary.dias.length > 0) {
    addSectionHeading("Roteiro dia a dia");
    for (const day of itinerary.dias) {
      addSubheading(day.title);
      for (const activity of day.activities) {
        addBullet(activity.text);
      }
      cursor.y += 6;
    }
  }

  if (itinerary.restaurantes) {
    addSectionHeading("Curadoria gastronômica");
    addParagraph(itinerary.restaurantes);
  }

  const linkSections: Array<[string, string]> = (
    [
      ["Transporte", itinerary.linksTransporte],
      ["Hospedagem", itinerary.linksHospedagem],
      ["Passeios e experiências", itinerary.linksPasseios],
      ["Seguro viagem", itinerary.linksSeguro],
      ["Chip e internet", itinerary.linksChip],
      ["Câmbio e conta global", itinerary.linksCambio],
      ["Transfer e guarda-volumes", itinerary.linksTransfer],
    ] as Array<[string, string]>
  ).filter(([, body]) => body.trim().length > 0);

  if (linkSections.length > 0) {
    addSectionHeading("Links diretos para reservas");
    for (const [label, body] of linkSections) {
      addSubheading(label);
      addLinksList(body);
    }
  }

  if (itinerary.checklist.length > 0) {
    addSectionHeading("Checklist personalizado de mala");
    for (const item of itinerary.checklist) {
      addBullet(item, true);
    }
    cursor.y += 6;
  }

  if (itinerary.essencial) {
    addSectionHeading("Informações essenciais do destino");
    addParagraph(itinerary.essencial, true);
  }

  if (itinerary.recomendacoes) {
    addSectionHeading("Recomendações práticas");
    addParagraph(itinerary.recomendacoes);
  }

  if (itinerary.dicas) {
    addSectionHeading("Dicas finais da curadoria");
    addParagraph(itinerary.dicas, true);
  }

  // --- RODAPÉ NUMERADO EM TODAS AS PÁGINAS ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(230, 224, 212);
    doc.setLineWidth(0.5);
    doc.line(PAGE_MARGIN, pageHeight - 34, pageWidth - PAGE_MARGIN, pageHeight - 34);
    doc.setFont("times", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    doc.text("Viagens inteligentes, memórias inesquecíveis", PAGE_MARGIN, pageHeight - 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - PAGE_MARGIN, pageHeight - 20, {
      align: "right",
    });
  }

  const slug =
    destination
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "viagem";

  doc.save(`roteiro-${slug}-luna.pdf`);
}
