"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LotFilters } from "@/components/lots/lot-filters";
import { LotGrid } from "@/components/lots/lot-grid";
import { formatCurrency } from "@/lib/utils";
import { Search, Filter, Package, ArrowLeft, ArrowRight, Building2, ExternalLink } from "lucide-react";
import Link from "next/link";

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [lots, setLots] = useState<Array<{
    lot_id: string;
    source: string;
    asset_type: string;
    title: string;
    appraisal_value: number | string;
    minimum_bid: number | string;
    discount_pct: number | string;
    state: string;
    city: string;
    neighborhood?: string | null;
    auction_date: string | Date;
    auction_modality: string;
    image_url?: string | null;
    attributes: Record<string, unknown>;
    has_analysis?: boolean;
  }>>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLots = useCallback(async (page = 1) => {
    setIsLoading(true);
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", page.toString());
    params.set("limit", "20");

    const url = `${window.location.origin}/api/lots?${params.toString()}`;

    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Erro ao buscar lotes");
      const data = await response.json();
      setLots(data.lots);
      setTotalCount(data.pagination.totalCount);
      setCurrentPage(data.pagination.page);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error("Erro ao buscar lotes:", error);
      setLots([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [searchParams]);

  // Fetch on mount and when searchParams change
  useEffect(() => {
    fetchLots(1);
  }, [searchParams.toString(), fetchLots]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", page.toString());
    router.push(`/?${params.toString()}`, { scroll: false });
  };

  // Initialize page from URL
  useEffect(() => {
    const page = parseInt(searchParams.get("page") || "1");
    if (page !== currentPage) {
      setCurrentPage(page);
      fetchLots(page);
    }
  }, [searchParams.get("page"), fetchLots, currentPage]);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <header className="border-b bg-gradient-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 py-12 sm:py-16">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
              Radar de <span className="text-primary">Leilões</span>
            </h1>
            <p className="mb-8 text-lg text-muted-foreground">
              Busca unificada de imóveis e veículos em leilões da Caixa, DETRAN,
              Receita Federal e Tribunais. Análise de editais com IA.
            </p>
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Package className="h-4 w-4" aria-hidden="true" />
                  <span>30+ lotes no seed</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Filtros avançados</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Filter className="h-4 w-4" aria-hidden="true" />
                  <span>Análise com IA</span>
                </span>
              </div>
              <Link
                href="/caixa"
                className="flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors text-sm font-medium"
              >
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Ver imóveis da Caixa</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Stats Bar */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {totalCount > 0 && (
              <>
                <span>{totalCount} lote{totalCount !== 1 ? "s" : ""} encontrado{totalCount !== 1 ? "s" : ""}</span>
                {currentPage > 1 && (
                  <span>(página {currentPage} de {totalPages})</span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Filters */}
        <section className="mb-6" aria-labelledby="filters-heading">
          <h2 id="filters-heading" className="sr-only">
            Filtros de busca
          </h2>
          <LotFilters
            initialFilters={{
              q: searchParams.get("q") || undefined,
              asset_type: searchParams.get("asset_type") || undefined,
              state: searchParams.get("state") || undefined,
              min_price: searchParams.get("min_price") || undefined,
              max_price: searchParams.get("max_price") || undefined,
              sort: searchParams.get("sort") || undefined,
            }}
          />
        </section>

        {/* Results */}
        <section aria-labelledby="results-heading">
          <h2 id="results-heading" className="sr-only">
            Resultados da busca
          </h2>
          <LotGrid
            lots={lots}
            isLoading={isLoading}
            totalCount={totalCount}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 mt-16">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>Radar de Leilões — MVP com scraping da Caixa implementado</p>
          <p className="mt-1">
            Fonte: Caixa (imóveis via scraping) • DETRAN (veículos mockados) • Dados atualizados periodicamente
          </p>
        </div>
      </footer>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}