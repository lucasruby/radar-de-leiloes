"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn, formatCurrency, formatDate, formatPercent, getAssetTypeLabel, getSourceLabel, getSourceUrl } from "@/lib/utils";
import { ImageGallery, ProxiedImage } from "@/components/lots/image-gallery";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TabsWithValue as Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScoreGaugeHorizontal } from "@/components/lots/score-gauge";
import { ViabilityPanel } from "@/components/lots/viability-panel";
import {
  Home,
  Car,
  MapPin,
  Calendar,
  Tag,
  ExternalLink,
  Filter,
  ChevronDown,
  ChevronUp,
  Grid,
  List,
  Search,
  Building,
  Gavel,
  Users,
  Clock,
  MapPin as MapPinIcon,
  Star,
  Target,
  TrendingUp,
  Package,
} from "lucide-react";

interface EventDetailClientProps {
  event: {
    event_id: string;
    source: string;
    source_event_ref: string;
    title: string;
    description: string | null;
    image_url: string | null;
    event_date: Date;
    event_type: string | null;
    modality: string | null;
    location_city: string | null;
    location_state: string | null;
    location_venue: string | null;
    organizer: string | null;
    organizer_logo: string | null;
    status: string;
    total_lots: number;
    source_url: string | null;
    attributes: Record<string, unknown>;
    created_at: Date;
    updated_at: Date;
    lots: Array<{
      lot_id: string;
      source: string;
      asset_type: string;
      title: string;
      description: string | null;
      appraisal_value: number | string;
      minimum_bid: number | string;
      discount_pct: number | string;
      opportunity_score: number | null;
      state: string;
      city: string;
      neighborhood: string | null;
      address: string | null;
      auction_date: Date;
      auction_modality: string;
      edital_url: string | null;
      edital_pdf_path: string | null;
      image_url: string | null;
      attributes: Record<string, unknown>;
      raw_payload: Record<string, unknown>;
      created_at: Date;
      updated_at: Date;
    }>;
  };
}

export function EventDetailClient({ event }: EventDetailClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"all" | "property" | "vehicle" | "electronics" | "jewelry" | "furniture" | "sports" | "watches" | "other">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"discount" | "price_asc" | "price_desc" | "date" | "score">("discount");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Asset type mapping
  const assetTypeMap: Record<string, "property" | "vehicle" | "electronics" | "jewelry" | "furniture" | "sports" | "watches" | "other"> = {
    property: "property",
    vehicle: "vehicle",
    electronics: "electronics",
    jewelry: "jewelry",
    furniture: "furniture",
    sports: "sports",
    watches: "watches",
    other: "other",
  };

  // Filter and sort lots
  const filteredLots = useMemo(() => {
    let lots = event.lots;

    // Filter by asset type
    if (activeTab !== "all") {
      lots = lots.filter((lot) => assetTypeMap[lot.asset_type] === activeTab);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      lots = lots.filter(
        (lot) =>
          lot.title.toLowerCase().includes(query) ||
          lot.city.toLowerCase().includes(query) ||
          lot.state.toLowerCase().includes(query) ||
          (lot.description?.toLowerCase().includes(query) ?? false)
      );
    }

    // Sort
    lots = [...lots].sort((a, b) => {
      switch (sortBy) {
        case "discount":
          return Number(b.discount_pct) - Number(a.discount_pct);
        case "price_asc":
          return Number(a.minimum_bid) - Number(b.minimum_bid);
        case "price_desc":
          return Number(b.minimum_bid) - Number(a.minimum_bid);
        case "date":
          return new Date(a.auction_date).getTime() - new Date(b.auction_date).getTime();
        case "score":
          return (b.opportunity_score ?? 0) - (a.opportunity_score ?? 0);
        default:
          return 0;
      }
    });

    return lots;
  }, [event.lots, activeTab, searchQuery, sortBy]);

  // Group lots by asset type for counts
  const lotsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const lot of event.lots) {
      counts[lot.asset_type] = (counts[lot.asset_type] || 0) + 1;
    }
    return counts;
  }, [event.lots]);

  // Calculate event stats
  const stats = useMemo(() => {
    const totalLots = event.lots.length;
    const totalValue = event.lots.reduce((sum, lot) => sum + Number(lot.appraisal_value || 0), 0);
    const avgDiscount = totalLots > 0
      ? event.lots.reduce((sum, lot) => sum + Number(lot.discount_pct || 0), 0) / totalLots
      : 0;
    const topDiscount = totalLots > 0
      ? Math.max(...event.lots.map((l) => Number(l.discount_pct || 0)))
      : 0;
    const propertyCount = lotsByType.property || 0;
    const vehicleCount = lotsByType.vehicle || 0;

    return { totalLots, totalValue, avgDiscount, topDiscount, propertyCount, vehicleCount };
  }, [event.lots, lotsByType]);

  const formatEventDate = (date: Date) => {
    return new Date(date).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return { variant: "success" as const, label: "Ativo" };
      case "upcoming":
        return { variant: "info" as const, label: "Próximo" };
      case "closed":
        return { variant: "secondary" as const, label: "Encerrado" };
      case "cancelled":
        return { variant: "destructive" as const, label: "Cancelado" };
      default:
        return { variant: "outline" as const, label: status };
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Event Hero */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-background to-background" />
        {event.image_url && (
          <div className="absolute inset-0 z-0">
            <ProxiedImage
              src={event.image_url}
              alt={event.title}
              className="w-full h-full object-cover opacity-15"
            />
          </div>
        )}
        <div className="relative container mx-auto px-4 py-12 lg:py-20">
          <div className="max-w-6xl mx-auto">
            <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="event-badges">
              <Badge variant="info">{getSourceLabel(event.source)}</Badge>
              <Badge variant="outline">{event.modality || "online"}</Badge>
              {event.event_type && <Badge variant="outline">{event.event_type}</Badge>}
              {getStatusBadge(event.status).variant && (
                <Badge variant={getStatusBadge(event.status).variant}>
                  {getStatusBadge(event.status).label}
                </Badge>
              )}
            </div>

            <h1 className="mb-4 text-4xl font-bold tracking-tight lg:text-5xl">
              {event.title}
            </h1>

            <div className="mb-6 flex flex-wrap items-center gap-4 text-muted-foreground">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="font-medium">{formatEventDate(event.event_date)}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPinIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {event.location_city}, {event.location_state}
                  {event.location_venue && ` - ${event.location_venue}`}
                </span>
              </div>
              {event.organizer && (
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{event.organizer}</span>
                </div>
              )}
            </div>

            {/* Event Stats */}
            <div className="hidden gap-8 lg:flex">
              <StatCard
                icon={Package}
                label="Total de Lotes"
                value={stats.totalLots.toString()}
              />
              <StatCard
                icon={Target}
                label="Maior Desconto"
                value={`${formatPercent(stats.topDiscount)}`}
              />
              <StatCard
                icon={TrendingUp}
                label="Desconto Médio"
                value={`${formatPercent(stats.avgDiscount)}`}
              />
              <StatCard
                icon={Home}
                label="Imóveis"
                value={stats.propertyCount.toString()}
              />
              <StatCard
                icon={Car}
                label="Veículos"
                value={stats.vehicleCount.toString()}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Toolbar */}
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <label htmlFor="search" className="sr-only">
              Buscar lotes
            </label>
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="search"
                type="search"
                placeholder="Buscar lotes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort" className="sr-only">
                Ordenar por
              </label>
              <select
                id="sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="discount">Maior desconto</option>
                <option value="price_asc">Menor preço</option>
                <option value="price_desc">Maior preço</option>
                <option value="date">Data do leilão</option>
                <option value="score">Nota de oportunidade</option>
              </select>
            </div>

            <div className="flex items-center gap-1 border rounded-lg p-1">
              <button
                onClick={() => setViewMode("grid")}
                className={cn(
                  "p-2 rounded transition-colors",
                  viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="Visualização em grade"
              >
                <Grid className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={cn(
                  "p-2 rounded transition-colors",
                  viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                aria-label="Visualização em lista"
              >
                <List className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {filteredLots.length} de {event.lots.length} lotes
            </span>
          </div>
        </div>

        {/* Asset Type Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
          <TabsList className="grid w-full grid-cols-5 lg:grid-cols-10">
            <TabsTrigger value="all">Todos ({event.lots.length})</TabsTrigger>
            {Object.entries(assetTypeMap).map(([key, label]) => (
              <TabsTrigger key={key} value={label as any} disabled={!lotsByType[key]}>
                {getAssetTypeLabel(label)} {lotsByType[key] ? `(${lotsByType[key]})` : ""}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Event Description */}
        {event.description && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Sobre o evento</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-muted-foreground">{event.description}</p>
            </CardContent>
          </Card>
        )}

        {/* Lots Grid/List */}
        {filteredLots.length === 0 ? (
          <div className="py-12 text-center">
            <Package className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-4 text-lg font-medium">Nenhum lote encontrado</h3>
            <p className="mt-2 text-muted-foreground">
              Tente ajustar os filtros ou a busca.
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div
            className="grid gap-6"
            style={{
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
            }}
          >
            {filteredLots.map((lot) => (
              <EventLotCard key={lot.lot_id} lot={lot} event={event} />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLots.map((lot) => (
              <EventLotRow key={lot.lot_id} lot={lot} event={event} />
            ))}
          </div>
        )}

        {/* Pagination placeholder */}
        {filteredLots.length > 50 && (
          <div className="mt-8 flex justify-center">
            <Button variant="outline" className="w-full max-w-md">
              Carregar mais lotes
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: React.ComponentType<any>; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-card p-4 shadow-sm border">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

interface EventLotCardProps {
  lot: EventDetailClientProps["event"]["lots"][0];
  event: EventDetailClientProps["event"];
}

function EventLotCard({ lot, event }: EventLotCardProps) {
  const assetType = lot.asset_type as "property" | "vehicle";
  const isProperty = assetType === "property";
  const discount = Number(lot.discount_pct);
  const appraisal = Number(lot.appraisal_value);
  const minimum = Number(lot.minimum_bid);
  const opportunityScore = lot.opportunity_score ?? null;
  const verdict = opportunityScore !== null ? getVerdictFromScore(opportunityScore) : "caution";

  return (
    <Link href={`/lotes/${lot.lot_id}`} className="block" data-testid="lot-card">
      <Card className="h-full flex flex-col overflow-hidden transition-all hover:shadow-lg">
        {/* Image */}
        <div className="relative h-48 w-full bg-muted overflow-hidden">
          {lot.image_url ? (
            <ProxiedImage
              src={lot.image_url}
              alt={lot.title}
              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {isProperty ? (
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Home className="h-8 w-8 text-primary" aria-hidden="true" />
                </div>
              ) : (
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Car className="h-8 w-8 text-primary" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {/* Badges */}
          <div className="absolute top-2 left-2 flex flex-col gap-1.5">
            <Badge variant="info" size="sm">
              {getSourceLabel(lot.source)}
            </Badge>
            <Badge variant={isProperty ? "default" : "secondary"} size="sm" data-testid="asset-type">
              {getAssetTypeLabel(assetType)}
            </Badge>
          </div>

          <div className="absolute top-2 right-2">
            <Badge
              variant={discount >= 50 ? "success" : discount >= 30 ? "warning" : "default"}
              className="text-sm font-bold px-3 py-1"
              data-testid="discount-badge"
            >
              -{formatPercent(discount)}
            </Badge>
          </div>

          {opportunityScore !== null && (
            <div className="absolute bottom-2 left-2 right-2">
              <ScoreGaugeHorizontal
                score={opportunityScore}
                verdict={verdict}
                showLabel={true}
              />
            </div>
          )}
        </div>

        <CardContent className="flex-1 p-4 pb-0 flex flex-col">
          <h3 className="mb-2 line-clamp-2 text-lg font-semibold">{lot.title}</h3>

          <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {lot.city}, {lot.state}
              {lot.neighborhood && ` - ${lot.neighborhood}`}
            </span>
          </div>

          {/* Price */}
          <div className="mb-4 flex items-baseline gap-3">
            <div className="flex-1">
              <p className="text-xs text-muted-foreground">Avaliação</p>
              <p className="text-sm line-through text-muted-foreground">{formatCurrency(appraisal)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Lance mínimo</p>
              <p className="text-xl font-bold text-primary">{formatCurrency(minimum)}</p>
            </div>
          </div>

          {/* Quick attributes */}
          <div className="mb-4 flex flex-wrap gap-1.5">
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
          <Button variant="ghost" size="sm" className="text-sm text-primary hover:underline">
            Ver detalhes
            <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </CardFooter>
      </Card>
    </Link>
  );
}

interface EventLotRowProps {
  lot: EventDetailClientProps["event"]["lots"][0];
  event: EventDetailClientProps["event"];
}

function EventLotRow({ lot, event }: EventLotRowProps) {
  const assetType = lot.asset_type as "property" | "vehicle";
  const isProperty = assetType === "property";
  const discount = Number(lot.discount_pct);
  const appraisal = Number(lot.appraisal_value);
  const minimum = Number(lot.minimum_bid);

  return (
    <Link href={`/lotes/${lot.lot_id}`} className="block" data-testid="lot-row">
      <Card className="flex flex-row overflow-hidden transition-all hover:shadow-md">
        <div className="relative h-full w-32 min-w-32 bg-muted flex-shrink-0 overflow-hidden">
          {lot.image_url ? (
            <ProxiedImage
              src={lot.image_url}
              alt={lot.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              {isProperty ? <Home className="h-8 w-8 text-muted-foreground" /> : <Car className="h-8 w-8 text-muted-foreground" />}
            </div>
          )}
        </div>

        <CardContent className="flex-1 p-4 flex flex-col justify-between lg:flex-row lg:items-center">
          <div className="flex-1 min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant="info" size="sm">{getSourceLabel(lot.source)}</Badge>
              <Badge variant={isProperty ? "default" : "secondary"} size="sm" data-testid="asset-type">
                {getAssetTypeLabel(assetType)}
              </Badge>
              <Badge
                variant={discount >= 50 ? "success" : discount >= 30 ? "warning" : "default"}
                size="sm"
                data-testid="discount-badge"
              >
                -{formatPercent(discount)}
              </Badge>
            </div>
            <h3 className="mb-1 truncate font-semibold">{lot.title}</h3>
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {lot.city}, {lot.state}
              {lot.neighborhood && ` - ${lot.neighborhood}`}
            </p>
          </div>

          <div className="mt-4 flex w-full flex-col items-end gap-2 lg:mt-0 lg:w-auto lg:flex-col">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Avaliação</p>
              <p className="text-lg font-medium line-through text-muted-foreground">{formatCurrency(appraisal)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Lance mínimo</p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(minimum)}</p>
            </div>
            <Button variant="ghost" size="sm" className="w-full lg:w-auto">
              Ver detalhes
            </Button>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function getVerdictFromScore(score: number): "recommend" | "caution" | "avoid" {
  if (score >= 70) return "recommend";
  if (score >= 40) return "caution";
  return "avoid";
}