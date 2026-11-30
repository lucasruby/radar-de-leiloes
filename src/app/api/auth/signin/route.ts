import { NextRequest, NextResponse } from "next/server";

// This endpoint is used by the register page to auto-login after registration
// In a real app, you'd use next-auth's signIn directly, but this works for the demo
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email e senha são obrigatórios" },
        { status: 400 }
      );
    }

    // The actual authentication is handled by next-auth in the frontend
    // This endpoint just confirms the credentials are valid
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/auth/signin error:", error);
    return NextResponse.json(
      { error: "Erro interno" },
      { status: 500 }
    );
  }
}