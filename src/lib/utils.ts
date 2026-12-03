import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("pt-BR").format(num);
}

export function formatPercent(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(num / 100);
}

export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function calculateDiscountPct(appraisal: number, minimum: number): number {
  if (appraisal <= 0) return 0;
  return Math.round(((1 - minimum / appraisal) * 100) * 100) / 100;
}

export function getScoreColor(score: number): string {
  if (score >= 80) return "text-green-600 dark:text-green-400";
  if (score >= 60) return "text-green-500 dark:text-green-400";
  if (score >= 40) return "text-yellow-600 dark:text-yellow-400";
  if (score >= 20) return "text-orange-600 dark:text-orange-400";
  return "text-red-600 dark:text-red-400";
}

export function getScoreLabel(score: number): string {
  if (score >= 80) return "Excelente";
  if (score >= 60) return "Boa";
  if (score >= 40) return "Regular";
  if (score >= 20) return "Ruim";
  return "Crítica";
}

export function getVerdictLabel(verdict: string): string {
  switch (verdict) {
    case "recommend":
      return "Recomendado";
    case "caution":
      return "Atenção";
    case "avoid":
      return "Não recomendado";
    default:
      return verdict;
  }
}

export function getVerdictColor(verdict: string): string {
  switch (verdict) {
    case "recommend":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "caution":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
    case "avoid":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400";
  }
}

export function getAssetTypeLabel(type: string): string {
  switch (type) {
    case "property":
      return "Imóvel";
    case "vehicle":
      return "Veículo";
    case "electronics":
      return "Eletrônicos";
    case "jewelry":
      return "Joias";
    case "furniture":
      return "Móveis";
    case "sports":
      return "Esportes";
    case "watches":
      return "Relógios";
    case "other":
      return "Outros";
    default:
      return type;
  }
}

export function getSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    caixa: "Caixa",
    detran: "DETRAN",
    receita: "Receita Federal",
    tribunal: "Tribunal",
    vip_leiloes: "VIP Leilões",
    superbid: "Superbid",
    freitas: "Freitas Leilões",
    sodre: "Sodré Santoro",
    zuk: "Zuk",
  };
  return labels[source] || source;
}

/** Retorna URL de origem do lote (para VIP Leilões = página do evento) */
export function getSourceUrl(lot: { source: string; attributes?: Record<string, unknown> }): string | null {
  if (lot.source === "vip_leiloes" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  if (lot.source === "superbid" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  if (lot.source === "caixa" && lot.attributes?.sourceUrl && lot.attributes?.sourceUrlValid !== false) {
    return lot.attributes.sourceUrl as string;
  }
  // Para outras fontes, usar edital_url se disponível
  return null;
}

/** Retorna URL do edital (PDF ou página de detalhes) respeitando validação */
export function getEditalUrl(lot: { source: string; attributes?: Record<string, unknown> }): string | null {
  if (lot.attributes?.editalUrl && lot.attributes?.editalUrlValid !== false) {
    return lot.attributes.editalUrl as string;
  }
  return null;
}

export function getOccupancyLabel(status: string): string {
  switch (status) {
    case "free":
      return "Livre";
    case "occupied":
      return "Ocupado";
    case "unknown":
    default:
      return "Desconhecido";
  }
}

export function getConditionLabel(condition: string): string {
  switch (condition) {
    case "good":
      return "Bom";
    case "fair":
      return "Regular";
    case "poor":
      return "Ruim";
    case "unknown":
    default:
      return "Desconhecido";
  }
}

export function getVerdictFromScore(score: number): "recommend" | "caution" | "avoid" {
  if (score >= 70) return "recommend";
  if (score >= 40) return "caution";
  return "avoid";
}