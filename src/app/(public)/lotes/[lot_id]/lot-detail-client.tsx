"use client";

import { useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { cn, formatCurrency, formatDate, formatPercent, getAssetTypeLabel, getSourceLabel, getSourceUrl, getEditalUrl, getOccupancyLabel, getConditionLabel, getVerdictLabel, getVerdictColor, getVerdictFromScore } from "@/lib/utils";
import { PropertyPlaceholder, VehiclePlaceholder, getPropertyPlaceholderType, getVehiclePlaceholderType } from "@/components/lots/placeholder-icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreGauge } from "@/components/lots/score-gauge";
import { Skeleton } from "@/components/ui/skeleton";
import { ViabilityPanel } from "@/components/lots/viability-panel";
import { Home, Car, MapPin, Calendar, Tag, ExternalLink, AlertCircle, CheckCircle, XCircle, Loader2, FileText, Shield, Building, User, Key, DollarSign, TrendingUp, ChevronDown, ChevronUp, ChevronLeft } from "lucide-react";

interface LotDetailClientProps {
  lot: {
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
    analyses: Array<{
      analysis_id: string;
      pdf_sha256: string;
      liens_and_debts: Record<string, unknown>;
      legal_status: Record<string, unknown>;
      estimated_total_cost: number | string;
      verdict: string;
      opportunity_score: number | string;
      score_rationale: string;
      model: string;
      tokens_in: number | string;
      tokens_out: number | string;
      created_at: Date;
    }>;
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
  latestAnalysis: {
    analysis_id: string;
    pdf_sha256: string;
    liens_and_debts: Record<string, unknown>;
    legal_status: Record<string, unknown>;
    estimated_total_cost: number | string;
    verdict: string;
    opportunity_score: number | string;
    score_rationale: string;
    model: string;
    tokens_in: number | string;
    tokens_out: number | string;
    created_at: Date;
  } | null;
}

export function LotDetailClient({ lot, latestAnalysis }: LotDetailClientProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(!!latestAnalysis);

  const assetType = lot.asset_type as "property" | "vehicle";
  const isProperty = assetType === "property";
  const AssetIcon = isProperty ? Home : Car;
  const discount = Number(lot.discount_pct);
  const appraisal = Number(lot.appraisal_value);
  const minimum = Number(lot.minimum_bid);

  // Opportunity Score do lote (FASE 1 - determinístico)
  const opportunityScore = lot.opportunity_score ?? null;
  const scoreVerdict = opportunityScore !== null ? getVerdictFromScore(opportunityScore) : "caution";

  const handleAnalyze = async () => {
    if (status === "unauthenticated") {
      signIn("credentials", { callbackUrl: pathname });
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch(`/api/lots/${lot.lot_id}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Erro ao analisar edital");
      }

      // Atualiza a página para mostrar a análise
      router.refresh();
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Erro desconhecido");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const canAnalyze = !!lot.edital_pdf_path;
  const hasAnalysis = !!latestAnalysis;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <a
              href="/"
              className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Voltar à busca
            </a>
            <div className="flex items-center gap-2">
              {/* Link para a fonte original (evento VIP Leilões, etc.) */}
              {getSourceUrl(lot) && (
                <a
                  href={getSourceUrl(lot)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                  title="Ver no site de origem"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Ver na fonte
                </a>
              )}
              {/* Link direto para edital PDF se diferente da fonte */}
              {lot.edital_url && lot.edital_url !== getSourceUrl(lot) && getEditalUrl(lot) && (
                <a
                  href={getEditalUrl(lot)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {lot.edital_url.toLowerCase().endsWith('.pdf') ? 'Edital oficial' : 'Detalhes no site oficial'}
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left Column - Lot Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title & Badges */}
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Badge variant="info">{getSourceLabel(lot.source)}</Badge>
                <Badge variant={isProperty ? "default" : "secondary"}>
                  {getAssetTypeLabel(assetType)}
                </Badge>
                <Badge
                  variant={discount >= 50 ? "success" : discount >= 30 ? "warning" : "default"}
                  className="text-sm font-bold"
                >
                  -{formatPercent(discount)}
                </Badge>
                <Badge variant="outline">{lot.auction_modality}</Badge>
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{lot.title}</h1>
              <p className="mt-2 flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {lot.city}, {lot.state}
                  {lot.neighborhood && ` - ${lot.neighborhood}`}
                </span>
              </p>
            </div>

            {/* Image */}
            <div className="rounded-lg overflow-hidden bg-muted">
              {lot.image_url ? (
                <img
                  src={lot.image_url}
                  alt={lot.title}
                  className="w-full h-64 object-cover"
                />
              ) : (
                <div className="flex h-64 w-full items-center justify-center">
                  {isProperty ? (
                    <PropertyPlaceholder type={getPropertyPlaceholderType(lot.attributes)} className="h-24 w-24" />
                  ) : (
                    <VehiclePlaceholder type={getVehiclePlaceholderType(lot.attributes)} className="h-24 w-24" />
                  )}
                </div>
              )}
            </div>

            {/* Price Summary */}
            <Card>
              <CardContent className="pt-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">Avaliação</p>
                    <p className="text-2xl font-bold line-through text-muted-foreground">
                      {formatCurrency(appraisal)}
                    </p>
                  </div>
                  <div className="text-center border-x sm:border-x-0 sm:border-y">
                    <p className="text-sm text-muted-foreground">Lance mínimo</p>
                    <p className="text-3xl font-bold text-primary">{formatCurrency(minimum)}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">Desconto</p>
                    <p className="text-3xl font-bold text-accent">-{formatPercent(discount)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Auction Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                  Informações do Leilão
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-muted-foreground">Data do leilão</dt>
                    <dd className="text-lg font-medium">{formatDate(lot.auction_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Modalidade</dt>
                    <dd className="text-lg font-medium capitalize">{lot.auction_modality}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Fonte</dt>
                    <dd className="text-lg font-medium">
                      {getSourceUrl(lot) ? (
                        <a href={getSourceUrl(lot)!} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                          {getSourceLabel(lot.source)}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        getSourceLabel(lot.source)
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Tipo</dt>
                    <dd className="text-lg font-medium">{getAssetTypeLabel(assetType)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* Description */}
            {lot.description && (
              <Card>
                <CardHeader>
                  <CardTitle>Descrição</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-muted-foreground">{lot.description}</p>
                </CardContent>
              </Card>
            )}

            {/* Attributes */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {isProperty ? <Building className="h-5 w-5" /> : <Car className="h-5 w-5" />}
                  Características
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {isProperty && lot.attributes && (
                    <>
                      {lot.attributes.area_m2 && (
                        <>
                          <dt className="text-sm text-muted-foreground">Área</dt>
                          <dd className="font-medium">
                            {Number(lot.attributes.area_m2).toLocaleString("pt-BR")} m²
                          </dd>
                        </>
                      )}
                      {lot.attributes.bedrooms && (
                        <>
                          <dt className="text-sm text-muted-foreground">Quartos</dt>
                          <dd className="font-medium">{Number(lot.attributes.bedrooms)}</dd>
                        </>
                      )}
                      {lot.attributes.parking_spaces && (
                        <>
                          <dt className="text-sm text-muted-foreground">Vagas</dt>
                          <dd className="font-medium">{Number(lot.attributes.parking_spaces)}</dd>
                        </>
                      )}
                      {lot.attributes.property_type && (
                        <>
                          <dt className="text-sm text-muted-foreground">Tipo</dt>
                          <dd className="font-medium capitalize">{lot.attributes.property_type as string}</dd>
                        </>
                      )}
                      {lot.attributes.occupancy_status && (
                        <>
                          <dt className="text-sm text-muted-foreground">Ocupação</dt>
                          <dd className="font-medium capitalize">
                            {getOccupancyStatusLabel(lot.attributes.occupancy_status as string)}
                          </dd>
                        </>
                      )}
                    </>
                  )}
                  {!isProperty && lot.attributes && (
                    <>
                      {lot.attributes.brand && lot.attributes.model && (
                        <>
                          <dt className="text-sm text-muted-foreground">Marca/Modelo</dt>
                          <dd className="font-medium">
                            {lot.attributes.brand as string} {lot.attributes.model as string}
                          </dd>
                        </>
                      )}
                      {lot.attributes.year && (
                        <>
                          <dt className="text-sm text-muted-foreground">Ano</dt>
                          <dd className="font-medium">{Number(lot.attributes.year)}</dd>
                        </>
                      )}
                      {lot.attributes.mileage && (
                        <>
                          <dt className="text-sm text-muted-foreground">Quilometragem</dt>
                          <dd className="font-medium">
                            {Number(lot.attributes.mileage).toLocaleString("pt-BR")} km
                          </dd>
                        </>
                      )}
                      {lot.attributes.plate_ending && (
                        <>
                          <dt className="text-sm text-muted-foreground">Final da placa</dt>
                          <dd className="font-medium">{lot.attributes.plate_ending as string}</dd>
                        </>
                      )}
                      {lot.attributes.condition && (
                        <>
                          <dt className="text-sm text-muted-foreground">Estado</dt>
                          <dd className="font-medium capitalize">
                            {getConditionLabel(lot.attributes.condition as string)}
                          </dd>
                        </>
                      )}
                    </>
                  )}
                </dl>
              </CardContent>
            </Card>

            {/* Address */}
            {lot.address && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                    Endereço
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{lot.address}</p>
                </CardContent>
              </Card>
            )}

            {/* Analysis Section */}
            <section id="analysis" className="space-y-4">
              <h2 className="text-2xl font-bold">Análise do Edital com IA</h2>

              {hasAnalysis ? (
                <AnalysisResult analysis={latestAnalysis} onRetry={handleAnalyze} />
              ) : canAnalyze ? (
                <AnalysisPrompt
                  onAnalyze={handleAnalyze}
                  isAnalyzing={isAnalyzing}
                  error={analysisError}
                  requiresAuth={status === "unauthenticated"}
                />
              ) : (
                <AnalysisUnavailable editalUrl={lot.edital_url} />
              )}
            </section>
          </div>

          {/* Right Column - Sticky Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 space-y-6">
              {/* Price Card */}
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Lance mínimo</p>
                      <p className="text-3xl font-bold text-primary">{formatCurrency(minimum)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-muted-foreground">Avaliação</p>
                      <p className="text-xl line-through text-muted-foreground">{formatCurrency(appraisal)}</p>
                    </div>
                    <div className="text-center pt-2 border-t">
                      <p className="text-sm text-muted-foreground">Desconto</p>
                      <p className="text-2xl font-bold text-accent">-{formatPercent(discount)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="space-y-3">
                {lot.edital_url && (
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => window.open(lot.edital_url!, "_blank", "noopener,noreferrer")}
                  >
                    <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                    {lot.edital_url.toLowerCase().endsWith('.pdf') ? 'Ver edital oficial' : 'Ver detalhes no site oficial'}
                  </Button>
                )}

                <Button
                  variant={hasAnalysis ? "secondary" : canAnalyze ? "default" : "outline"}
                  className="w-full justify-start"
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || (!canAnalyze && !hasAnalysis)}
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Analisando...
                    </>
                  ) : hasAnalysis ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                      Análise concluída
                    </>
                  ) : canAnalyze ? (
                    <>
                      <Shield className="mr-2 h-4 w-4" aria-hidden="true" />
                      Analisar com IA
                    </>
                  ) : (
                    <>
                      <XCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                      Edital não disponível
                    </>
                  )}
                </Button>
              </div>

              {/* Quick Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Resumo rápido</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Fonte</span>
                    <span className="font-medium">
                      {getSourceUrl(lot) ? (
                        <a href={getSourceUrl(lot)!} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                          {getSourceLabel(lot.source)}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        getSourceLabel(lot.source)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tipo</span>
                    <span className="font-medium">{getAssetTypeLabel(assetType)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Leilão</span>
                    <span className="font-medium">{formatDate(lot.auction_date)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Modalidade</span>
                    <span className="font-medium capitalize">{lot.auction_modality}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Opportunity Score (FASE 1 - Determinístico) */}
              {opportunityScore !== null && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" aria-hidden="true" />
                      Nota de Oportunidade
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScoreGauge
                      score={opportunityScore}
                      verdict={scoreVerdict}
                      size="md"
                    />
                    <p className="mt-2 text-xs text-muted-foreground text-center">
                      Calculada automaticamente baseada em desconto, liquidez e fatores de risco
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Viability Calculator (FASE 2 - Lance Justo) */}
              <ViabilityPanel
                lot={{ lot_id: lot.lot_id, appraisal_value: lot.appraisal_value }}
                viabilities={lot.viabilities || []}
                onSave={async () => {
                  // The panel handles its own save
                }}
              />

              {/* Score from AI Analysis (if available) */}
              {hasAnalysis && latestAnalysis && (
                <Card className="border-accent/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-accent" aria-hidden="true" />
                      Análise de Edital com IA
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScoreGauge
                      score={Number(latestAnalysis.opportunity_score)}
                      verdict={latestAnalysis.verdict as "recommend" | "caution" | "avoid"}
                      size="md"
                    />
                    <div className="mt-2">
                      <Badge variant="outline" className="w-full" onClick={() => setShowAnalysis(true)}>
                        Ver análise completa
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function AnalysisResult({ analysis, onRetry }: { analysis: NonNullable<LotDetailClientProps["latestAnalysis"]>; onRetry: () => void }) {
  const liens = analysis.liens_and_debts as Record<string, unknown>;
  const legal = analysis.legal_status as Record<string, unknown>;
  const totalDebts = Number(liens.condominium || 0) + Number(liens.iptu || 0) +
    (Array.isArray(liens.other) ? liens.other.reduce((sum: number, d: any) => sum + (d.amount || 0), 0) : 0);

  return (
    <Card className="border-accent/30">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-accent" aria-hidden="true" />
            Análise concluída
          </CardTitle>
          <Badge variant="outline" onClick={onRetry}>
            Analisar novamente
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Score */}
        <ScoreGauge
          score={Number(analysis.opportunity_score)}
          verdict={analysis.verdict as "recommend" | "caution" | "avoid"}
          size="lg"
        />

        {/* Verdict Badge */}
        <div className={cn("inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold", getVerdictColor(analysis.verdict))}>
          <span>{getVerdictLabel(analysis.verdict)}</span>
        </div>

        {/* Rationale */}
        <div className="p-4 bg-muted/50 rounded-lg">
          <h4 className="mb-2 font-medium">Justificativa da nota</h4>
          <p className="text-sm text-muted-foreground">{analysis.score_rationale}</p>
        </div>

        {/* Liens & Debts */}
        {totalDebts > 0 && (
          <div className="space-y-3">
            <h4 className="flex items-center gap-2 font-medium">
              <DollarSign className="h-5 w-5" aria-hidden="true" />
              Ônus e dívidas identificados
            </h4>
            <dl className="grid gap-2 sm:grid-cols-2 text-sm">
              {Number(liens.condominium) > 0 && (
                <>
                  <dt className="text-muted-foreground">Condomínio</dt>
                  <dd className="font-medium text-destructive">
                    {formatCurrency(Number(liens.condominium))}
                  </dd>
                </>
              )}
              {Number(liens.iptu) > 0 && (
                <>
                  <dt className="text-muted-foreground">IPTU</dt>
                  <dd className="font-medium text-destructive">
                    {formatCurrency(Number(liens.iptu))}
                  </dd>
                </>
              )}
              {Array.isArray(liens.other) && liens.other.map((d: any, i: number) => (
                <div key={i} className="sm:col-span-2 flex justify-between">
                  <dt className="text-muted-foreground">{d.description}</dt>
                  <dd className="font-medium text-destructive">{formatCurrency(d.amount)}</dd>
                </div>
              ))}
              <div className="sm:col-span-2 border-t pt-2 flex justify-between font-bold">
                <dt>Total estimado</dt>
                <dd className="text-destructive">{formatCurrency(totalDebts)}</dd>
              </div>
            </dl>
          </div>
        )}

        {/* Legal Status */}
        <div className="space-y-3">
          <h4 className="flex items-center gap-2 font-medium">
            <Shield className="h-5 w-5" aria-hidden="true" />
            Situação jurídica
          </h4>
          <dl className="grid gap-2 sm:grid-cols-2 text-sm">
            <dt className="text-muted-foreground">Ocupação</dt>
            <dd className="font-medium capitalize">
              {getOccupancyStatusLabel(legal.occupancy as string)}
            </dd>
            {Array.isArray(legal.restrictions) && legal.restrictions.length > 0 && (
              <>
                <dt className="text-muted-foreground">Restrições</dt>
                <dd className="font-medium text-destructive">
                  {legal.restrictions.join(", ")}
                </dd>
              </>
            )}
            {Array.isArray(legal.lawsuits) && legal.lawsuits.length > 0 && (
              <>
                <dt className="text-muted-foreground">Ações judiciais</dt>
                <dd className="sm:col-span-2">
                  <ul className="list-disc list-inside text-sm text-muted-foreground">
                    {legal.lawsuits.map((l: any, i: number) => (
                      <li key={i}>{l.type}: {l.description} ({l.risk_level})</li>
                    ))}
                  </ul>
                </dd>
              </>
            )}
          </dl>
        </div>

        {/* Estimated Total Cost */}
        <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Custo total estimado</span>
            <span className="text-2xl font-bold text-primary">
              {formatCurrency(Number(analysis.estimated_total_cost))}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Lance mínimo + ônus estimados. Não inclui custos cartorários, ITBI, comissão do leiloeiro.
          </p>
        </div>

        {/* Meta */}
        <div className="pt-4 border-t text-xs text-muted-foreground flex flex-wrap gap-4">
          <span>Modelo: {analysis.model}</span>
          <span>Tokens: {analysis.tokens_in} in / {analysis.tokens_out} out</span>
          <span>Analisado em: {formatDate(analysis.created_at)}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function AnalysisPrompt({
  onAnalyze,
  isAnalyzing,
  error,
  requiresAuth,
}: {
  onAnalyze: () => void;
  isAnalyzing: boolean;
  error: string | null;
  requiresAuth: boolean;
}) {
  return (
    <Card className="border-primary/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
          Análise disponível
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">
          Este lote possui o PDF do edital disponível para análise automática com IA.
          A análise extrai ônus, dívidas, situação de ocupação e calcula a nota de oportunidade.
        </p>

        {requiresAuth && (
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <User className="inline h-4 w-4 mr-1" aria-hidden="true" />
              Faça login para solicitar a análise.
            </p>
          </div>
        )}

        {error && (
          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-sm text-destructive" role="alert">
              <AlertCircle className="inline h-4 w-4 mr-1" aria-hidden="true" />
              {error}
            </p>
          </div>
        )}

        <Button
          onClick={onAnalyze}
          disabled={isAnalyzing || requiresAuth}
          className="w-full"
          size="lg"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Analisando edital...
            </>
          ) : requiresAuth ? (
            <>
              <User className="mr-2 h-4 w-4" aria-hidden="true" />
              Entrar para analisar
            </>
          ) : (
            <>
              <Shield className="mr-2 h-4 w-4" aria-hidden="true" />
              Analisar com IA
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          Custo estimado: ~$0,01 por análise • Cache por 30 dias
        </p>
      </CardContent>
    </Card>
  );
}

function AnalysisUnavailable({ editalUrl }: { editalUrl: string | null }) {
  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <XCircle className="h-5 w-5" aria-hidden="true" />
          Análise não disponível
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">
          O PDF deste edital não está disponível localmente para análise automática.
          No Ciclo 2, o scraper fará o download e parse dos editais automaticamente.
        </p>
        {editalUrl && (
          <a
            href={editalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Ver edital no site oficial
          </a>
        )}
      </CardContent>
    </Card>
  );
}

function getOccupancyStatusLabel(status: string): string {
  switch (status) {
    case "free": return "Livre";
    case "occupied": return "Ocupado";
    case "unknown": return "Desconhecido";
    default: return status;
  }
}