import { extractText } from "unpdf";

export interface ExtractedPdf {
  text: string;
  pageCount: number;
  error?: string;
}

/**
 * Extrai texto de um arquivo PDF local
 * Retorna o texto concatenado de todas as páginas
 */
export async function extractPdfText(filePath: string): Promise<ExtractedPdf> {
  try {
    // No Next.js, o caminho público é relativo a process.cwd()
    const fs = await import("fs/promises");
    const path = await import("path");

    const fullPath = path.resolve(process.cwd(), "public", filePath);

    const fileBuffer = await fs.readFile(fullPath);
    const uint8Array = new Uint8Array(fileBuffer);

    const { text, totalPages } = await extractText(uint8Array, { mergePages: true });

    if (!text || text.trim().length < 100) {
      return {
        text: "",
        pageCount: totalPages,
        error: "PDF parece ser uma imagem escaneada (sem texto extraível). Use OCR.",
      };
    }

    return {
      text: text.trim(),
      pageCount: totalPages,
    };
  } catch (error) {
    console.error("Erro ao extrair texto do PDF:", error);
    return {
      text: "",
      pageCount: 0,
      error: error instanceof Error ? error.message : "Erro desconhecido ao ler PDF",
    };
  }
}

/**
 * Limita o texto para caber no contexto do modelo
 */
export function truncateForModel(text: string, maxChars: number = 30000): string {
  if (text.length <= maxChars) return text;

  // Tenta cortar em uma quebra de página ou parágrafo
  const truncated = text.slice(0, maxChars);
  const lastBreak = Math.max(
    truncated.lastIndexOf("\n\n"),
    truncated.lastIndexOf("\n"),
    truncated.lastIndexOf(". ")
  );

  if (lastBreak > maxChars * 0.7) {
    return truncated.slice(0, lastBreak) + "\n\n[...texto truncado...]";
  }

  return truncated + "\n\n[...texto truncado...]";
}