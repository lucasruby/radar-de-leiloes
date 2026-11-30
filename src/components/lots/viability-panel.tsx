"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { ViabilityCalculator } from "./viability-calculator";
import { Button } from "@/components/ui/button";
import { Calculator } from "lucide-react";

interface ViabilityPanelProps {
  lot: {
    lot_id: string;
    appraisal_value: number | string;
  };
  viabilities: Array<{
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
}

export function ViabilityPanel({ lot, viabilities, onSave }: ViabilityPanelProps) {
  const isMobile = useMediaQuery("(max-width: 768px)");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ViabilityPanelProps["viabilities"][0] | null>(null);

  const content = (
    <ViabilityCalculator
      lot={lot}
      initialViability={editing || undefined}
      onSave={async (data) => {
        await onSave(data);
        setEditing(null);
        setOpen(false);
      }}
      onClose={() => {
        setEditing(null);
        setOpen(false);
      }}
    />
  );

  const handleOpen = () => {
    setOpen(true);
  };

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="w-full" onClick={handleOpen}>
            <Calculator className="mr-2 h-4 w-4" aria-hidden="true" />
            Viabilidade
          </Button>
        </SheetTrigger>
        <SheetContent className="p-0 max-h-[90vh] overflow-y-auto">{content}</SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" onClick={handleOpen}>
          <Calculator className="mr-2 h-4 w-4" aria-hidden="true" />
          Viabilidade
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0">{content}</DialogContent>
    </Dialog>
  );
}