import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function POST() {
  try {
    const session = await auth();
    // NextAuth handles session clearing via the client
    // This endpoint is just for the logout button to call
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/auth/signout error:", error);
    return NextResponse.json({ error: "Erro ao sair" }, { status: 500 });
  }
}