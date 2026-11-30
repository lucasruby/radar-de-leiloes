import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyzeEdital } from "@/lib/ai/analyzer";
import { calculateOpportunityScore } from "@/lib/scoring";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ lot_id: string }> }
) {
  try {
    // Verifica autenticação
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Não autorizado. Faça login para analisar editais." },
        { status: 401 }
      );
    }

    const { lot_id } = await params;

    // Busca o lote
    const lot = await db.lot.findUnique({
      where: { lot_id },
      select: {
        lot_id: true,
        title: true,
        edital_pdf_path: true,
        edital_url: true,
        minimum_bid: true,
        appraisal_value: true,
        discount_pct: true,
        asset_type: true,
        attributes: true,
        state: true,
        city: true,
      },
    });

    if (!lot) {
      return NextResponse.json(
        { error: "Lote não encontrado" },
        { status: 404 }
      );
    }

    // Verifica se tem PDF local
    if (!lot.edital_pdf_path) {
      return NextResponse.json(
        {
          error: "PDF do edital não disponível para análise automática",
          code: "NO_PDF",
          edital_url: lot.edital_url,
        },
        { status: 400 }
      );
    }

    // Verifica cache pelo hash do PDF (simulado - em produção calcularia o hash real)
    // Por enquanto, usa o caminho do PDF como chave
    const pdfKey = lot.edital_pdf_path;

    const cachedAnalysis = await db.editalAnalysis.findFirst({
      where: {
        lot_id,
        pdf_sha256: pdfKey, // Usando path como proxy do hash no MVP
      },
      orderBy: { created_at: "desc" },
    });

    if (cachedAnalysis) {
      // Registra uso mesmo vindo do cache
      await db.usageEvent.create({
        data: {
          user_id: session.user.id,
          event_type: "edital_analysis",
          lot_id,
        },
      });

      return NextResponse.json({
        ...cachedAnalysis,
        cached: true,
        opportunity_score: Number(cachedAnalysis.opportunity_score),
        estimated_total_cost: Number(cachedAnalysis.estimated_total_cost),
        tokens_in: Number(cachedAnalysis.tokens_in),
        tokens_out: Number(cachedAnalysis.tokens_out),
      });
    }

    // Chama a análise de IA
    const analysisResult = await analyzeEdital({
      pdfPath: lot.edital_pdf_path,
      lotData: {
        title: lot.title,
        minimum_bid: Number(lot.minimum_bid),
        appraisal_value: Number(lot.appraisal_value),
        discount_pct: Number(lot.discount_pct),
        asset_type: lot.asset_type,
        attributes: lot.attributes as Record<string, unknown>,
        state: lot.state,
        city: lot.city,
      },
    });

    // Calcula a nota por código (determinístico)
    const scoringResult = calculateOpportunityScore({
      discount_pct: Number(lot.discount_pct),
      occupancy: analysisResult.legal_status?.occupancy || "unknown",
      liens: analysisResult.liens_and_debts || { condominium: 0, iptu: 0, other: [] },
      asset_type: lot.asset_type as "property" | "vehicle",
      liquidity: "medium",
      lot_minimum_bid: Number(lot.minimum_bid),
    });

    // Salva análise no banco
    const savedAnalysis = await db.editalAnalysis.create({
      data: {
        lot_id,
        pdf_sha256: pdfKey,
        liens_and_debts: analysisResult.liens_and_debts,
        legal_status: analysisResult.legal_status,
        estimated_total_cost: analysisResult.estimated_total_cost,
        verdict: scoringResult.verdict,
        opportunity_score: scoringResult.score,
        score_rationale: scoringResult.rationale,
        model: analysisResult.model,
        tokens_in: analysisResult.tokens_in,
        tokens_out: analysisResult.tokens_out,
      },
    });

    // Registra evento de uso
    await db.usageEvent.create({
      data: {
        user_id: session.user.id,
        event_type: "edital_analysis",
        lot_id,
      },
    });

    return NextResponse.json({
      ...savedAnalysis,
      cached: false,
      opportunity_score: Number(savedAnalysis.opportunity_score),
      estimated_total_cost: Number(savedAnalysis.estimated_total_cost),
      tokens_in: Number(savedAnalysis.tokens_in),
      tokens_out: Number(savedAnalysis.tokens_out),
    });
  } catch (error) {
    console.error("POST /api/lots/[lot_id]/analysis error:", error);

    if (error instanceof Error) {
      // Erros conhecidos
      if (error.message.includes("PDF")) {
        return NextResponse.json(
          { error: "Não foi possível ler o PDF do edital. O arquivo pode ser uma imagem escaneada.", code: "PDF_READ_ERROR" },
          { status: 400 }
        );
      }
      if (error.message.includes("API")) {
        return NextResponse.json(
          { error: "Falha na comunicação com a IA. Tente novamente em instantes.", code: "AI_API_ERROR" },
          { status: 502 }
        );
      }
      if (error.message.includes("JSON")) {
        return NextResponse.json(
          { error: "Resposta da IA em formato inválido. Tente novamente.", code: "AI_JSON_ERROR" },
          { status: 502 }
        );
      }
    }

    return NextResponse.json(
      { error: "Erro interno ao analisar edital", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}