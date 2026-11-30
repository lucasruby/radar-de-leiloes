"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LotGrid } from "@/components/lots/lot-grid";
import { formatCurrency } from "@/lib/utils";
import { Building2, Filter, X, MapPin, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export function CaixaPropertiesClient() {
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
  const [stats, setStats] = useState<{ minPrice: number; maxPrice: number; avgPrice: number } | null>(null);

  const [filters, setFilters] = useState({
    state: searchParams.get("state") || "",
    min_price: searchParams.get("min_price") || "",
    max_price: searchParams.get("max_price") || "",
    sort: searchParams.get("sort") || "discount_desc",
  });

  const fetchLots = useCallback(async (page = 1) => {
    setIsLoading(true);
    const params = new URLSearchParams();
    params.set("source", "caixa");
    params.set("asset_type", "property");
    params.set("page", page.toString());
    params.set("limit", "20");

    if (filters.state) params.set("state", filters.state);
    if (filters.min_price) params.set("min_price", filters.min_price);
    if (filters.max_price) params.set("max_price", filters.max_price);
    if (filters.sort) params.set("sort", filters.sort);

    try {
      const response = await fetch(`/api/lots?${params.toString()}`);
      if (!response.ok) throw new Error("Erro ao buscar imóveis");
      const data = await response.json();
      setLots(data.lots);
      setTotalCount(data.pagination.totalCount);
      setCurrentPage(data.pagination.page);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error("Erro ao buscar imóveis Caixa:", error);
      setLots([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  const fetchStats = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set("source", "caixa");
      params.set("asset_type", "property");
      if (filters.state) params.set("state", filters.state);

      const response = await fetch(`/api/lots/stats?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error("Erro ao buscar estatísticas:", error);
    }
  }, [filters.state]);

  useEffect(() => {
    fetchLots(1);
    fetchStats();
  }, [fetchLots, fetchStats]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", page.toString());
    router.push(`/caixa?${params.toString()}`, { scroll: false });
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.set("page", "1");
    router.push(`/caixa?${params.toString()}`);
  };

  const clearFilters = () => {
    setFilters({ state: "", min_price: "", max_price: "", sort: "discount_desc" });
    router.push("/caixa");
  };

  const hasActiveFilters = filters.state || filters.min_price || filters.max_price;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-gradient-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 py-8 sm:py-12">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
              <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                  <Building2 className="h-8 w-8 text-primary" aria-hidden="true" />
                  Imóveis Caixa
                </h1>
                <p className="mt-2 text-muted-foreground">
                  Leilões de imóveis da Caixa Econômica Federal — Dados atualizados via scraping
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="text-sm">
                  {totalCount} imóvel{totalCount !== 1 ? "s" : ""}
                </Badge>
                <Button variant="outline" size="sm" onClick={clearFilters} disabled={!hasActiveFilters}>
                  <X className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Limpar filtros
                </Button>
              </div>
            </div>

            {/* Stats Cards */}
            {stats && (
              <div className="grid gap-4 sm:grid-cols-3 mb-6">
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                        <DollarSign className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Menor lance</p>
                        <p className="text-xl font-bold">{formatCurrency(stats.minPrice)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                        <DollarSign className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Maior lance</p>
                        <p className="text-xl font-bold">{formatCurrency(stats.maxPrice)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                        <DollarSign className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Lance médio</p>
                        <p className="text-xl font-bold">{formatCurrency(stats.avgPrice)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {/* Filters Sidebar + Results */}
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Sidebar Filters */}
            <aside className="lg:w-64 flex-shrink-0">
              <Card className="sticky top-24">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Filter className="h-5 w-5" aria-hidden="true" />
                    Filtros
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Estado */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Estado</label>
                    <select
                      value={filters.state}
                      onChange={(e) => handleFilterChange("state", e.target.value)}
                      className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Todos os estados</option>
                      {STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  {/* Faixa de Preço */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Faixa de preço (R$)</label>
                    <div className="space-y-2">
                      <Input
                        type="number"
                        placeholder="Mínimo"
                        value={filters.min_price}
                        onChange={(e) => handleFilterChange("min_price", e.target.value)}
                        className="h-9"
                      />
                      <Input
                        type="number"
                        placeholder="Máximo"
                        value={filters.max_price}
                        onChange={(e) => handleFilterChange("max_price", e.target.value)}
                        className="h-9"
                      />
                    </div>
                  </div>

                  {/* Ordenação */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Ordenar por</label>
                    <select
                      value={filters.sort}
                      onChange={(e) => handleFilterChange("sort", e.target.value)}
                      className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="discount_desc">Maior desconto</option>
                      <option value="price_asc">Menor preço</option>
                      <option value="price_desc">Maior preço</option>
                      <option value="date_asc">Leilão mais próximo</option>
                      <option value="date_desc">Leilão mais distante</option>
                      <option value="newest">Mais recentes</option>
                    </select>
                  </div>

                  {/* Active filters tags */}
                  {hasActiveFilters && (
                    <div className="pt-4 border-t space-y-2">
                      <p className="text-xs text-muted-foreground">Filtros ativos:</p>
                      {filters.state && (
                        <Badge variant="outline" className="w-full justify-start" onClick={() => handleFilterChange("state", "")}>
                          <MapPin className="h-3 w-3 mr-1" />
                          {filters.state}
                          <X className="ml-1 h-3 w-3" />
                        </Badge>
                      )}
                      {filters.min_price && (
                        <Badge variant="outline" className="w-full justify-start" onClick={() => handleFilterChange("min_price", "")}>
                          <DollarSign className="h-3 w-3 mr-1" />
                          Mín: {formatCurrency(filters.min_price)}
                          <X className="ml-1 h-3 w-3" />
                        </Badge>
                      )}
                      {filters.max_price && (
                        <Badge variant="outline" className="w-full justify-start" onClick={() => handleFilterChange("max_price", "")}>
                          <DollarSign className="h-3 w-3 mr-1" />
                          Máx: {formatCurrency(filters.max_price)}
                          <X className="ml-1 h-3 w-3" />
                        </Badge>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </aside>

            {/* Results */}
            <div className="flex-1 min-w-0">
              <LotGrid
                lots={lots}
                isLoading={isLoading}
                totalCount={totalCount}
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 mt-16">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>Dados obtidos via scraping do site <a href="https://venda-imoveis.caixa.gov.br" target="_blank" rel="noopener" className="text-primary hover:underline">venda-imoveis.caixa.gov.br</a></p>
          <p className="mt-1">Última atualização: {new Date().toLocaleDateString("pt-BR")}</p>
        </div>      </footer>
    </div>
  );
}