"use client";

import Link from "next/link";
import { cn, formatCurrency, formatPercent, getAssetTypeLabel, getSourceLabel, getVerdictFromScore, getSourceUrl, getEditalUrl } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Home, Car, MapPin, Calendar, Tag, ExternalLink } from "lucide-react";
import { ScoreGaugeHorizontal } from "@/components/lots/score-gauge";
import { ViabilityPanel } from "@/components/lots/viability-panel";
import { PropertyPlaceholder, VehiclePlaceholder, getPropertyPlaceholderType, getVehiclePlaceholderType } from "@/components/lots/placeholder-icons";

interface LotCardProps {
  lot: {
    lot_id: string;
    source: string;
    asset_type: string;
    title: string;
    appraisal_value: number | string;
    minimum_bid: number | string;
    discount_pct: number | string;
    opportunity_score?: number | null;
    state: string;
    city: string;
    neighborhood?: string | null;
    auction_date: string | Date;
    auction_modality: string;
    image_url?: string | null;
    attributes: Record<string, unknown>;
    has_analysis?: boolean;
    viabilities?: Array<{
      viability_id: string;
      name: string;
      desired_discount_pct: number;
      itbi_pct: number;
      registro_cost: number;
      condominio_debt: number;
      iptu_debt: number;
      commission_pct: number;
      renovation_cost: number;
    }>;
  };
  priority?: boolean;
}

export function LotCard({ lot, priority = false }: LotCardProps) {
  const assetType = lot.asset_type as "property" | "vehicle";
  const isProperty = assetType === "property";
  const AssetIcon = isProperty ? Home : Car;
  const discount = Number(lot.discount_pct);
  const appraisal = Number(lot.appraisal_value);
  const minimum = Number(lot.minimum_bid);
  const opportunityScore = lot.opportunity_score ?? null;
  const verdict = opportunityScore !== null ? getVerdictFromScore(opportunityScore) : "caution";

  return (
    <Link
      href={`/lotes/${lot.lot_id}`}
      data-testid="lot-card"
      className={cn(
        "block h-full transition-all duration-200 hover:shadow-lg hover:-translate-y-1",
        priority && "ring-2 ring-primary/20"
      )}
    >
      <Card className="h-full flex flex-col overflow-hidden">
        {/* Image/Placeholder */}
        <div
          className={cn(
            "relative h-40 w-full bg-muted overflow-hidden",
            priority && "before:absolute before:inset-0 before:bg-primary/5"
          )}
        >
          {lot.image_url ? (
            <img
              src={lot.image_url}
              alt={lot.title}
              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {isProperty ? (
                <PropertyPlaceholder type={getPropertyPlaceholderType(lot.attributes)} className="h-24 w-24" />
              ) : (
                <VehiclePlaceholder type={getVehiclePlaceholderType(lot.attributes)} className="h-24 w-24" />
              )}
            </div>
          )}
          {/* Badges overlay */}
          <div className="absolute top-2 left-2 flex flex-col gap-1.5">
            <Badge variant="info" size="sm">
              {getSourceLabel(lot.source)}
            </Badge>
            <Badge
              variant={assetType === "property" ? "default" : "secondary"}
              size="sm"
              data-testid="asset-type"
            >
              {getAssetTypeLabel(assetType)}
            </Badge>
          </div>
          {/* Discount badge */}
          <div className="absolute top-2 right-2">
            <Badge
              variant={discount >= 50 ? "success" : discount >= 30 ? "warning" : "default"}
              className="text-sm font-bold px-3 py-1"
              data-testid="discount-badge"
            >
              -{formatPercent(discount)}
            </Badge>
          </div>
        </div>

        <CardContent className="flex-1 p-4 pb-0 flex flex-col">
          <h3 className="mb-2 line-clamp-2 text-lg font-semibold text-foreground">
            {lot.title}
          </h3>

          <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate" data-testid="state">
              {lot.city}, {lot.state}
              {lot.neighborhood && ` - ${lot.neighborhood}`}
            </span>
          </div>

          <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Leilão: {new Date(lot.auction_date).toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </span>
          </div>

          {/* Price info */}
          <div className="mt-auto flex items-baseline gap-3">
            <div className="flex-1">
              <p className="text-xs text-muted-foreground">Avaliação</p>
              <p className="text-sm line-through text-muted-foreground">
                {formatCurrency(appraisal)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Lance mínimo</p>
              <p className="text-xl font-bold text-primary">{formatCurrency(minimum)}</p>
            </div>
          </div>

          {/* Opportunity Score */}
          {opportunityScore !== null && (
            <div className="mt-3 pt-3 border-t">
              <ScoreGaugeHorizontal
                score={opportunityScore}
                verdict={verdict}
                showLabel={true}
              />
            </div>
          )}

          {/* Attributes preview */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {isProperty && lot.attributes && (
              <>
                {lot.attributes.area_m2 && (
                  <Badge variant="outline" size="sm">
                    {Number(lot.attributes.area_m2).toLocaleString("pt-BR")} m²
                  </Badge>
                )}
                {lot.attributes.bedrooms && (
                  <Badge variant="outline" size="sm">
                    {Number(lot.attributes.bedrooms)} quartos
                  </Badge>
                )}
                {lot.attributes.property_type && (
                  <Badge variant="outline" size="sm">
                    {lot.attributes.property_type as string}
                  </Badge>
                )}
              </>
            )}
            {!isProperty && lot.attributes && (
              <>
                {lot.attributes.brand && lot.attributes.model && (
                  <Badge variant="outline" size="sm">
                    {lot.attributes.brand as string} {lot.attributes.model as string}
                  </Badge>
                )}
                {lot.attributes.year && (
                  <Badge variant="outline" size="sm">
                    {Number(lot.attributes.year)}
                  </Badge>
                )}
                {lot.attributes.mileage && (
                  <Badge variant="outline" size="sm">
                    {Number(lot.attributes.mileage).toLocaleString("pt-BR")} km
                  </Badge>
                )}
              </>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t pt-4">
          <Badge
            variant={
              lot.auction_modality === "online"
                ? "info"
                : lot.auction_modality === "presencial"
                ? "secondary"
                : "outline"
            }
            size="sm"
          >
            {lot.auction_modality}
          </Badge>
          <div className="flex items-center gap-2">
            {getSourceUrl(lot) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(getSourceUrl(lot)!, "_blank", "noopener,noreferrer")}
                className="flex items-center gap-1 text-sm text-primary hover:underline"
                title="Ver no site de origem"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Ver na fonte
              </Button>
            )}
            {lot.edital_url && lot.edital_url !== getSourceUrl(lot) && getEditalUrl(lot) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(getEditalUrl(lot)!, "_blank", "noopener,noreferrer")}
                className="flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {lot.edital_url.toLowerCase().endsWith(".pdf") ? "Edital oficial" : "Detalhes no site oficial"}
              </Button>
            )}
          </div>
        </CardFooter>

        {/* Viability Panel */}
        <ViabilityPanel
          lot={{ lot_id: lot.lot_id, appraisal_value: lot.appraisal_value }}
          viabilities={lot.viabilities || []}
          onSave={async () => {
            // The panel handles its own save, this is just a placeholder
            // The actual save is handled by the panel's internal onSave
          }}
        />
      </Card>
    </Link>
  );
}