import { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { LotDetailClient } from "./lot-detail-client";
import { Suspense } from "react";

interface PageProps {
  params: Promise<{ lot_id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lot_id } = await params;
  const lot = await db.lot.findUnique({
    where: { lot_id },
    select: { title: true, city: true, state: true, minimum_bid: true },
  });

  if (!lot) {
    return { title: "Lote não encontrado" };
  }

  return {
    title: `${lot.title} | ${lot.city}/${lot.state} | Radar de Leilões`,
    description: `Lote em leilão: ${lot.title} em ${lot.city}/${lot.state}. Lance mínimo: R$ ${Number(lot.minimum_bid).toLocaleString("pt-BR")}.`,
  };
}

export default async function LotDetailPage({ params }: PageProps) {
  const { lot_id } = await params;

  const lot = await db.lot.findUnique({
    where: { lot_id },
    include: {
      analyses: {
        orderBy: { created_at: "desc" },
        take: 1,
      },
    },
  });

  if (!lot) {
    notFound();
  }

  // Convert Decimal fields to numbers for client component
  const lotForClient = {
    ...lot,
    appraisal_value: Number(lot.appraisal_value),
    minimum_bid: Number(lot.minimum_bid),
    discount_pct: Number(lot.discount_pct),
    attributes: lot.attributes as Record<string, unknown>,
    raw_payload: lot.raw_payload as Record<string, unknown>,
    analyses: lot.analyses.map((a) => ({
      ...a,
      estimated_total_cost: Number(a.estimated_total_cost),
      opportunity_score: Number(a.opportunity_score),
      tokens_in: Number(a.tokens_in),
      tokens_out: Number(a.tokens_out),
      liens_and_debts: a.liens_and_debts as Record<string, unknown>,
      legal_status: a.legal_status as Record<string, unknown>,
    })),
  };

  const latestAnalysis = lotForClient.analyses[0] || null;

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <LotDetailClient lot={lotForClient as any} latestAnalysis={latestAnalysis as any} />
    </Suspense>
  );
}