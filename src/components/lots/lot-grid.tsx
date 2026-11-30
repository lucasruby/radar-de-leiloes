"use client";

import { cn, formatCurrency } from "@/lib/utils";
import { LotCard } from "./lot-card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Package } from "lucide-react";

interface LotGridProps {
  lots: Array<{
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
  }>;
  isLoading?: boolean;
  totalCount?: number;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

export function LotGrid({
  lots,
  isLoading = false,
  totalCount = 0,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
}: LotGridProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <LotCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (lots.length === 0) {
    return (
      <EmptyState
        icon="filter"
        title="Nenhum lote encontrado"
        description="Tente ajustar os filtros ou limpar a busca para ver mais resultados."
        action={{
          label: "Limpar filtros",
          onClick: () => window.location.href = "/",
          variant: "outline",
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {totalCount} lote{totalCount !== 1 ? "s" : ""} encontrado{totalCount !== 1 ? "s" : ""}
          {currentPage > 1 && ` (página ${currentPage} de ${totalPages})`}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {lots.map((lot) => (
          <LotCard key={lot.lot_id} lot={lot} />
        ))}
      </div>

      {totalPages > 1 && onPageChange && (
        <div className="mt-6 flex items-center justify-center gap-1">
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="h-10 w-10 rounded-md border border-input bg-background text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:pointer-events-none"
            aria-label="Página anterior"
          >
            ‹
          </button>
          {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
            let pageNum: number;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }
            return (
              <button
                key={pageNum}
                onClick={() => onPageChange(pageNum)}
                className={cn(
                  "h-10 w-10 rounded-md text-sm font-medium transition-colors",
                  currentPage === pageNum
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent hover:text-accent-foreground"
                )}
                aria-label={`Página ${pageNum}`}
                aria-current={currentPage === pageNum ? "page" : undefined}
              >
                {pageNum}
              </button>
            );
          })}
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="h-10 w-10 rounded-md border border-input bg-background text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:pointer-events-none"
            aria-label="Próxima página"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

function LotCardSkeleton() {
  return (
    <div className="h-full flex flex-col overflow-hidden rounded-lg border bg-card">
      <Skeleton className="h-40 w-full" />
      <div className="flex-1 p-4 space-y-4">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
        <div className="flex items-baseline justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-28" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-24" />
        </div>
      </div>
      <div className="border-t p-4">
        <Skeleton className="h-6 w-24" />
      </div>
    </div>
  );
}