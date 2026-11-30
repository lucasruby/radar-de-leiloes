"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn, formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Filter, SlidersHorizontal, ChevronDown } from "lucide-react";

const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

const ASSET_TYPES = [
  { value: "property", label: "Imóveis" },
  { value: "vehicle", label: "Veículos" },
] as const;

const SORT_OPTIONS = [
  { value: "discount_desc", label: "Maior desconto" },
  { value: "price_asc", label: "Menor preço" },
  { value: "price_desc", label: "Maior preço" },
  { value: "date_asc", label: "Leilão mais próximo" },
  { value: "date_desc", label: "Leilão mais distante" },
  { value: "newest", label: "Mais recentes" },
] as const;

interface LotFiltersProps {
  initialFilters?: {
    q?: string;
    asset_type?: string;
    state?: string;
    min_price?: string;
    max_price?: string;
    sort?: string;
  };
}

export function LotFilters({ initialFilters = {} }: LotFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isExpanded, setIsExpanded] = React.useState(false);
  const [localFilters, setLocalFilters] = React.useState({
    q: searchParams.get("q") || initialFilters.q || "",
    asset_type: searchParams.get("asset_type") || initialFilters.asset_type || "",
    state: searchParams.get("state") || initialFilters.state || "",
    min_price: searchParams.get("min_price") || initialFilters.min_price || "",
    max_price: searchParams.get("max_price") || initialFilters.max_price || "",
    sort: searchParams.get("sort") || initialFilters.sort || "discount_desc",
  });

  const hasActiveFilters = React.useMemo(() => {
    return (
      localFilters.q ||
      localFilters.asset_type ||
      localFilters.state ||
      localFilters.min_price ||
      localFilters.max_price
    );
  }, [localFilters]);

  const updateFilter = (key: string, value: string) => {
    setLocalFilters((prev) => ({ ...prev, [key]: value }));
  };

  const applyFilters = (updatedFilters?: Partial<typeof localFilters>) => {
    const filtersToApply = updatedFilters ? { ...localFilters, ...updatedFilters } : localFilters;
    const params = new URLSearchParams();
    Object.entries(filtersToApply).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    params.set("page", "1");
    router.push(`/?${params.toString()}`);
  };

  const handleApplyFilters = () => applyFilters();

  const clearFilters = () => {
    setLocalFilters({
      q: "",
      asset_type: "",
      state: "",
      min_price: "",
      max_price: "",
      sort: "discount_desc",
    });
    router.push("/");
  };

  const clearSingleFilter = (key: string) => {
    setLocalFilters((prev) => ({ ...prev, [key]: "" }));
    const params = new URLSearchParams(searchParams);
    params.delete(key);
    params.set("page", "1");
    router.push(`/?${params.toString()}`);
  };

  return (
    <div className="w-full">
      {/* Compact filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Input
            placeholder="Buscar por título, cidade, bairro..."
            value={localFilters.q}
            onChange={(e) => updateFilter("q", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            className="pl-10"
          />
          <Filter className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        </div>

        {/* Asset type */}
        <div className="w-full sm:w-40">
          <select
            name="asset_type"
            value={localFilters.asset_type}
            onChange={(e) => {
              const value = e.target.value;
              updateFilter("asset_type", value);
              applyFilters({ asset_type: value });
            }}
            className="flex h-10 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos os tipos</option>
            {ASSET_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* State */}
        <div className="w-full sm:w-32">
          <select
            name="state"
            value={localFilters.state}
            onChange={(e) => {
              const value = e.target.value;
              updateFilter("state", value);
              applyFilters({ state: value });
            }}
            className="flex h-10 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos estados</option>
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Price range - compact */}
        <div className="flex items-center gap-2 w-full sm:w-64">
          <Input
            type="number"
            placeholder="Mín"
            value={localFilters.min_price}
            onChange={(e) => updateFilter("min_price", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            className="w-24"
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="number"
            placeholder="Máx"
            value={localFilters.max_price}
            onChange={(e) => updateFilter("max_price", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            className="w-24"
          />
        </div>

        {/* Sort */}
        <div className="w-full sm:w-48">
          <select
            name="sort"
            value={localFilters.sort}
            onChange={(e) => {
              const value = e.target.value;
              updateFilter("sort", value);
              applyFilters({ sort: value });
            }}
            className="flex h-10 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {SORT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleApplyFilters} disabled={!hasActiveFilters}>
            <SlidersHorizontal className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Aplicar
          </Button>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Limpar</span>
            </Button>
          )}
        </div>
      </div>

      {/* Expanded filters - active filter tags */}
      {hasActiveFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2 animate-in">
          <span className="text-xs text-muted-foreground">Filtros ativos:</span>
          {localFilters.q && (
            <Badge variant="outline" onClick={() => clearSingleFilter("q")}>
              Busca: "{localFilters.q}" <X className="ml-1 h-3 w-3" aria-hidden="true" />
            </Badge>
          )}
          {localFilters.asset_type && (
            <Badge variant="outline" onClick={() => clearSingleFilter("asset_type")}>
              {ASSET_TYPES.find((t) => t.value === localFilters.asset_type)?.label}
              <X className="ml-1 h-3 w-3" aria-hidden="true" />
            </Badge>
          )}
          {localFilters.state && (
            <Badge variant="outline" onClick={() => clearSingleFilter("state")}>
              {localFilters.state} <X className="ml-1 h-3 w-3" aria-hidden="true" />
            </Badge>
          )}
          {localFilters.min_price && (
            <Badge variant="outline" onClick={() => clearSingleFilter("min_price")}>
              Mín: {formatCurrency(localFilters.min_price)} <X className="ml-1 h-3 w-3" aria-hidden="true" />
            </Badge>
          )}
          {localFilters.max_price && (
            <Badge variant="outline" onClick={() => clearSingleFilter("max_price")}>
              Máx: {formatCurrency(localFilters.max_price)} <X className="ml-1 h-3 w-3" aria-hidden="true" />
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Limpar todos
          </Button>
        </div>
      )}

      {/* Expandable advanced filters */}
      <Button
        variant="ghost"
        size="sm"
        className="mt-3 w-full sm:w-auto justify-start"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <ChevronDown className={cn("mr-1.5 h-4 w-4 transition-transform", isExpanded && "rotate-180")} aria-hidden="true" />
        {isExpanded ? "Menos filtros" : "Mais filtros"}
      </Button>

      {isExpanded && (
        <div className="mt-3 animate-in grid gap-4 sm:grid-cols-2">
          {/* Additional advanced filters could go here */}
          <div className="sm:col-span-2">
            <p className="text-sm text-muted-foreground">
              Filtros avançados (modalidade, ocupação, etc.) serão adicionados na próxima iteração.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}