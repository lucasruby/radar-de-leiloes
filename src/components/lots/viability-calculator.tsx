"use client";

import { useState, useEffect } from "react";
import { calculateViability, DEFAULT_COSTS, ViabilityResult, ViabilityInput } from "@/lib/utils/viability";
import { formatCurrency } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Save, RotateCcw, Calculator, X } from "lucide-react";

const PRESETS = [
  { name: "Conservador", discount: 20, color: "blue" },
  { name: "Moderado", discount: 30, color: "green" },
  { name: "Agressivo", discount: 40, color: "orange" },
] as const;

interface ViabilityCalculatorProps {
  lot: {
    lot_id: string;
    appraisal_value: number | string;
  };
  initialViability?: {
    desired_discount_pct: number;
    itbi_pct: number;
    registro_cost: number;
    condominio_debt: number;
    iptu_debt: number;
    commission_pct: number;
    renovation_cost: number;
  };
  // API expects snake_case
  onSave: (data: {
    desired_discount_pct: number;
    itbi_pct: number;
    registro_cost: number;
    condominio_debt: number;
    iptu_debt: number;
    commission_pct: number;
    renovation_cost: number;
    name?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function ViabilityCalculator({
  lot,
  initialViability,
  onSave,
  onClose,
}: ViabilityCalculatorProps) {
  const appraisal = Number(lot.appraisal_value || 0);
  const [discount, setDiscount] = useState(initialViability?.desired_discount_pct ?? 30);
  const [costs, setCosts] = useState({
    itbi: Number(initialViability?.itbi_pct ?? DEFAULT_COSTS.itbi_pct),
    registro: Number(initialViability?.registro_cost ?? DEFAULT_COSTS.registro),
    condominio: Number(initialViability?.condominio_debt ?? 0),
    iptu: Number(initialViability?.iptu_debt ?? 0),
    commission: Number(initialViability?.commission_pct ?? DEFAULT_COSTS.commission_pct),
    renovation: Number(initialViability?.renovation_cost ?? 0),
  });
  const [result, setResult] = useState<ViabilityResult | null>(null);
  const [saving, setSaving] = useState(false);

  // Recalculate on change
  useEffect(() => {
    if (appraisal > 0) {
      setResult(calculateViability({
        appraisalValue: appraisal,
        desiredDiscountPct: discount,
        extraCosts: costs,
      }));
    }
  }, [appraisal, discount, costs]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        desired_discount_pct: discount,
        itbi_pct: costs.itbi,
        registro_cost: costs.registro,
        condominio_debt: costs.condominio,
        iptu_debt: costs.iptu,
        commission_pct: costs.commission,
        renovation_cost: costs.renovation,
        name: "Custom",
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDiscount(30);
    setCosts({
      itbi: DEFAULT_COSTS.itbi_pct,
      registro: DEFAULT_COSTS.registro,
      condominio: 0,
      iptu: 0,
      commission: DEFAULT_COSTS.commission_pct,
      renovation: 0,
    });
  };

  const getPresetColorClasses = (color: string) => {
    switch (color) {
      case "blue": return "border-blue-500 text-blue-700 hover:bg-blue-50";
      case "green": return "border-green-500 text-green-700 hover:bg-green-50";
      case "orange": return "border-orange-500 text-orange-700 hover:bg-orange-50";
      default: return "";
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardContent className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Calculadora de Viabilidade</h3>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={saving}>
            <X className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Fechar</span>
          </Button>
        </div>

        {/* Presets */}
        <div className="space-y-2">
          <Label>Presets rápidos</Label>
          <div className="flex gap-2 flex-wrap">
            {PRESETS.map((p) => (
              <Button
                key={p.name}
                variant={discount === p.discount ? "default" : "outline"}
                className={`${getPresetColorClasses(p.color)} h-9 px-3`}
                onClick={() => setDiscount(p.discount)}
                disabled={saving}
              >
                {p.name} ({p.discount}%)
              </Button>
            ))}
          </div>
        </div>

        {/* Discount Slider */}
        <div className="space-y-2">
          <Label>Desconto desejado: {discount}%</Label>
          <Slider
            value={[discount]}
            onValueChange={([v]) => setDiscount(v)}
            min={0}
            max={100}
            step={1}
            disabled={saving}
          />
        </div>

        {/* Extra Costs */}
        <div className="space-y-3 border-t pt-4">
          <Label className="font-medium">Custos extras</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            <CostInput
              label="ITBI (%)"
              value={costs.itbi}
              onChange={(v) => setCosts((c) => ({ ...c, itbi: v }))}
              suffix="%"
              step={0.1}
              disabled={saving}
            />
            <CostInput
              label="Registro (R$)"
              value={costs.registro}
              onChange={(v) => setCosts((c) => ({ ...c, registro: v }))}
              step={100}
              disabled={saving}
            />
            <CostInput
              label="Condomínio atrasado (R$)"
              value={costs.condominio}
              onChange={(v) => setCosts((c) => ({ ...c, condominio: v }))}
              step={100}
              disabled={saving}
            />
            <CostInput
              label="IPTU atrasado (R$)"
              value={costs.iptu}
              onChange={(v) => setCosts((c) => ({ ...c, iptu: v }))}
              step={100}
              disabled={saving}
            />
            <CostInput
              label="Comissão leiloeiro (%)"
              value={costs.commission}
              onChange={(v) => setCosts((c) => ({ ...c, commission: v }))}
              suffix="%"
              step={0.1}
              disabled={saving}
            />
            <CostInput
              label="Reforma estimada (R$)"
              value={costs.renovation}
              onChange={(v) => setCosts((c) => ({ ...c, renovation: v }))}
              step={100}
              disabled={saving}
            />
          </div>
        </div>

        {/* Results */}
        {result && (
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-sm text-muted-foreground">Lance Máximo</p>
                <p className="text-2xl font-bold text-primary">{formatCurrency(result.max_bid)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Custo Total</p>
                <p className="text-2xl font-bold text-foreground">{formatCurrency(result.total_cost)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div>
                <p className="text-muted-foreground">% Avaliação</p>
                <p className="font-bold">{result.appraisal_pct.toFixed(1)}%</p>
              </div>
              {result.roi_pct !== undefined && (
                <div>
                  <p className="text-muted-foreground">ROI estimado</p>
                  <p className="font-bold text-green-600">{result.roi_pct.toFixed(1)}%/ano</p>
                </div>
              )}
              {result.break_even_months && (
                <div>
                  <p className="text-muted-foreground">Break-even</p>
                  <p className="font-bold">{result.break_even_months} meses</p>
                </div>
              )}
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSave} className="flex-1" disabled={saving}>
                {saving ? (
                  <>
                    <svg className="mr-2 h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                    Salvar cenário
                  </>
                )}
              </Button>
              <Button variant="outline" onClick={handleReset} disabled={saving}>
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface CostInputProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
  step?: number;
  disabled?: boolean;
}

function CostInput({ label, value, onChange, suffix, step = 1, disabled }: CostInputProps) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="relative">
        <Input
          type="number"
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className={suffix ? "pr-8" : ""}
          disabled={disabled}
        />
        {suffix && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}