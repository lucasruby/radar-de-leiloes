import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Gavel, ExternalLink, Scale } from "lucide-react";
import { formatNumber } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface InstitutionSummary {
  source: string;
  label: string;
  count: number;
  lastUpdated: string;
}

async function fetchInstitutions(): Promise<InstitutionSummary[]> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${baseUrl}/api/instituicoes`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error("Failed to fetch institutions");
  return res.json();
}

export default async function InstituicoesPage() {
  const institutions = await fetchInstitutions();
  const totalLots = institutions.reduce((a, b) => a + b.count, 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-gradient-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 py-8 sm:py-12">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
              <Scale className="h-8 w-8 text-primary" aria-hidden="true" />
              Instituições
            </h1>
            <p className="mt-2 text-muted-foreground">
              Fontes oficiais de leilões — {institutions.length} instituições, {formatNumber(totalLots)} imóveis
            </p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {institutions.length === 0 ? (
            <div className="text-center py-16">
              <div className="h-12 w-12 text-muted-foreground/50 mx-auto" />
              <p className="mt-4 text-muted-foreground">Nenhuma instituição encontrada</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {institutions.map((inst) => (
                <Link key={inst.source} href={`/lotes?source=${inst.source}`} className="block">
                  <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                        {inst.label}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold">{formatNumber(inst.count)}</span>
                        <span className="text-sm text-muted-foreground">imóvel{inst.count !== 1 ? "s" : ""}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Gavel className="h-3.5 w-3.5" aria-hidden="true" />
                        <time dateTime={inst.lastUpdated}>
                          Atualizado: {new Date(inst.lastUpdated).toLocaleDateString("pt-BR")}
                        </time>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t">
                        <span className="text-sm font-medium text-primary flex items-center gap-1">
                          Ver lotes
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}