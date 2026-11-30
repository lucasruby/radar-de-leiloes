import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";

const preferencesSchema = z.object({
  asset_type: z.enum(["property", "vehicle"]).nullable().optional(),
  states: z.array(z.string().length(2)).optional(),
  min_price: z.number().positive().nullable().optional(),
  max_price: z.number().positive().nullable().optional(),
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const preferences = await db.userPreference.findUnique({
      where: { user_id: session.user.id },
    });

    return NextResponse.json(preferences || {
      asset_type: null,
      states: [],
      min_price: null,
      max_price: null,
    });
  } catch (error) {
    console.error("GET /api/me/preferences error:", error);
    return NextResponse.json({ error: "Erro ao buscar preferências" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = preferencesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const preferences = await db.userPreference.upsert({
      where: { user_id: session.user.id },
      update: parsed.data,
      create: {
        user_id: session.user.id,
        ...parsed.data,
      },
    });

    return NextResponse.json(preferences);
  } catch (error) {
    console.error("PUT /api/me/preferences error:", error);
    return NextResponse.json({ error: "Erro ao salvar preferências" }, { status: 500 });
  }
}