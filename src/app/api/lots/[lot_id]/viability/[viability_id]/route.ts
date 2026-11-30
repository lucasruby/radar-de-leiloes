import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { calculateViability, DEFAULT_COSTS } from "@/lib/utils/viability";
import { viabilityInputSchema } from "@/lib/validators/viability";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ lot_id: string; viability_id: string }> }
) {
  try {
    const { lot_id, viability_id } = await params;
    const body = await request.json();

    // Validate with Zod
    const input = viabilityInputSchema.parse(body);

    // Get lot for appraisal value
    const lot = await db.lot.findUnique({ where: { lot_id } });
    if (!lot) {
      return NextResponse.json({ error: 'Lote não encontrado' }, { status: 404 });
    }

    // Check if viability exists
    const existing = await db.lotViability.findUnique({ where: { viability_id } });
    if (!existing || existing.lot_id !== lot_id) {
      return NextResponse.json({ error: 'Viabilidade não encontrada' }, { status: 404 });
    }

    // Calculate viability
    const result = calculateViability({
      appraisalValue: Number(lot.appraisal_value || 0),
      desiredDiscountPct: input.desired_discount_pct,
      extraCosts: {
        itbi: input.itbi_pct !== undefined && input.itbi_pct > 1 ? undefined : input.itbi_pct,
        registro: input.registro_cost,
        condominio: input.condominio_debt,
        iptu: input.iptu_debt,
        commission: input.commission_pct !== undefined && input.commission_pct > 1 ? undefined : input.commission_pct,
        renovation: input.renovation_cost,
      },
      monthly_rent: input.monthly_rent,
      estimated_resale: input.estimated_resale,
    });

    // Update
    const viability = await db.lotViability.update({
      where: { viability_id },
      data: {
        name: input.name || existing.name,
        desired_discount_pct: input.desired_discount_pct,
        itbi_pct: input.itbi_pct ?? DEFAULT_COSTS.itbi_pct,
        registro_cost: input.registro_cost ?? DEFAULT_COSTS.registro,
        condominio_debt: input.condominio_debt ?? 0,
        iptu_debt: input.iptu_debt ?? 0,
        commission_pct: input.commission_pct ?? DEFAULT_COSTS.commission_pct,
        renovation_cost: input.renovation_cost ?? 0,
        max_bid: result.max_bid,
        total_cost: result.total_cost,
        roi_pct: result.roi_pct ?? null,
        break_even_months: result.break_even_months ?? null,
        appraisal_pct: result.appraisal_pct,
      }
    });

    return NextResponse.json({
      viability: {
        ...viability,
        desired_discount_pct: Number(viability.desired_discount_pct),
        itbi_pct: Number(viability.itbi_pct),
        registro_cost: Number(viability.registro_cost),
        condominio_debt: Number(viability.condominio_debt),
        iptu_debt: Number(viability.iptu_debt),
        commission_pct: Number(viability.commission_pct),
        renovation_cost: Number(viability.renovation_cost),
        max_bid: Number(viability.max_bid),
        total_cost: Number(viability.total_cost),
        roi_pct: viability.roi_pct ? Number(viability.roi_pct) : null,
        appraisal_pct: Number(viability.appraisal_pct),
      }
    });
  } catch (error) {
    console.error("PUT /api/lots/[lot_id]/viability/[viability_id] error:", error);
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Dados inválidos', details: error.message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao atualizar viabilidade" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ lot_id: string; viability_id: string }> }
) {
  try {
    const { lot_id, viability_id } = await params;

    // Check if viability exists
    const existing = await db.lotViability.findUnique({ where: { viability_id } });
    if (!existing || existing.lot_id !== lot_id) {
      return NextResponse.json({ error: 'Viabilidade não encontrada' }, { status: 404 });
    }

    await db.lotViability.delete({ where: { viability_id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/lots/[lot_id]/viability/[viability_id] error:", error);
    return NextResponse.json(
      { error: "Erro ao deletar viabilidade" },
      { status: 500 }
    );
  }
}