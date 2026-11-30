// API route para disparar scraping da Caixa manualmente
// Protegido por autenticação (apenas admins ou usuários autenticados)

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { runCaixaScraper } from '@/lib/scrapers/caixa';

// Type assertion for next-auth v5 beta types
type SessionWithUser = {
  user: {
    id: string;
    email?: string | null;
    name?: string | null;
  };
} | null;

export async function POST(request: NextRequest) {
  try {
    // Verifica autenticação
    const session = await auth() as unknown as SessionWithUser;
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Parse body
    const body = await request.json().catch(() => ({}));
    const maxPages = body.maxPages ? Math.min(Math.max(1, parseInt(body.maxPages)), 50) : 10;

    console.log(`[API] Iniciando scraping Caixa (maxPages: ${maxPages}) por usuário ${session.user.email}`);

    const result = await runCaixaScraper(maxPages);

    return NextResponse.json({
      success: result.success,
      stats: result.stats,
      errors: result.errors.map(e => ({
        step: e.step,
        message: e.message,
        url: e.url,
        lotRef: e.lotRef,
        timestamp: e.timestamp.toISOString(),
      })),
    });
  } catch (error) {
    console.error('[API] Erro no scraping:', error);
    return NextResponse.json(
      { error: 'Erro interno ao executar scraping' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth() as unknown as SessionWithUser;
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Não autorizado' },
        { status: 401 }
      );
    }

    // Retorna status do último scraping (se tivéssemos persistido)
    return NextResponse.json({
      message: 'Use POST para iniciar scraping',
      example: { maxPages: 10 },
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Erro interno' },
      { status: 500 }
    );
  }
}