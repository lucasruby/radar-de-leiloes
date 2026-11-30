// API route para estatísticas de lotes (usado pela página da Caixa)

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const source = searchParams.get("source");
    const asset_type = searchParams.get("asset_type");
    const state = searchParams.get("state");

    const where: Record<string, unknown> = {};
    if (source) where.source = source;
    if (asset_type) where.asset_type = asset_type;
    if (state) where.state = state;

    const [agg, count] = await Promise.all([
      db.lot.aggregate({
        where,
        _min: { minimum_bid: true },
        _max: { minimum_bid: true },
        _avg: { minimum_bid: true },
      }),
      db.lot.count({ where }),
    ]);

    return NextResponse.json({
      minPrice: Number(agg._min.minimum_bid || 0),
      maxPrice: Number(agg._max.minimum_bid || 0),
      avgPrice: Number(agg._avg.minimum_bid || 0),
      totalCount: count,
    });
  } catch (error) {
    console.error("GET /api/lots/stats error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar estatísticas" },
      { status: 500 }
    );
  }
}