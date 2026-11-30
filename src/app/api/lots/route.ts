import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Pagination
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const skip = (page - 1) * limit;

    // Filters
    const q = searchParams.get("q")?.trim();
    const asset_type = searchParams.get("asset_type");
    const state = searchParams.get("state");
    const min_price = searchParams.get("min_price");
    const max_price = searchParams.get("max_price");
    const source = searchParams.get("source");
    const sort = searchParams.get("sort") || "discount_desc";

    // Build where clause
    const where: Prisma.LotWhereInput = {};

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { neighborhood: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    if (asset_type) where.asset_type = asset_type;
    if (state) where.state = state;
    if (source) where.source = source;

    if (min_price || max_price) {
      where.minimum_bid = {};
      if (min_price) where.minimum_bid.gte = parseFloat(min_price);
      if (max_price) where.minimum_bid.lte = parseFloat(max_price);
    }

    // Build orderBy
    let orderBy: Record<string, string> = { discount_pct: "desc" };
    switch (sort) {
      case "price_asc":
        orderBy = { minimum_bid: "asc" };
        break;
      case "price_desc":
        orderBy = { minimum_bid: "desc" };
        break;
      case "date_asc":
        orderBy = { auction_date: "asc" };
        break;
      case "date_desc":
        orderBy = { auction_date: "desc" };
        break;
      case "newest":
        orderBy = { created_at: "desc" };
        break;
      default:
        orderBy = { discount_pct: "desc" };
    }

    // Execute queries
    const [lots, totalCount] = await Promise.all([
      db.lot.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          lot_id: true,
          source: true,
          source_lot_ref: true,
          asset_type: true,
          title: true,
          description: true,
          appraisal_value: true,
          minimum_bid: true,
          discount_pct: true,
          opportunity_score: true,
          state: true,
          city: true,
          neighborhood: true,
          address: true,
          auction_date: true,
          auction_modality: true,
          edital_url: true,
          edital_pdf_path: true,
          image_url: true,
          attributes: true,
          raw_payload: true,
          created_at: true,
          updated_at: true,
        },
      }),
      db.lot.count({ where }),
    ]);

    // Check which lots have analysis available (for the example PDF)
    const lotIds = lots.map((l) => l.lot_id);
    const analyses = await db.editalAnalysis.findMany({
      where: { lot_id: { in: lotIds } },
      select: { lot_id: true },
    });
    const analyzedLotIds = new Set(analyses.map((a) => a.lot_id));

    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      lots: lots.map((lot) => ({
        ...lot,
        has_analysis: analyzedLotIds.has(lot.lot_id),
        appraisal_value: Number(lot.appraisal_value),
        minimum_bid: Number(lot.minimum_bid),
        discount_pct: Number(lot.discount_pct),
        opportunity_score: lot.opportunity_score ?? null,
      })),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("GET /api/lots error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar lotes" },
      { status: 500 }
    );
  }
}