import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSourceLabel } from "@/lib/utils";

export async function GET() {
  try {
    const groups = await db.lot.groupBy({
      by: ["source"],
      _count: { source: true },
      _max: { created_at: true },
      orderBy: { _count: { source: "desc" } },
    });

    const data = groups.map((g) => ({
      source: g.source,
      label: getSourceLabel(g.source),
      count: g._count.source,
      lastUpdated: g._max.created_at?.toISOString() ?? new Date().toISOString(),
    }));

    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/instituicoes error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar instituições" },
      { status: 500 }
    );
  }
}