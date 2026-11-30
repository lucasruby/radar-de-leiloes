"use client";

import { Home, Building, TreePine, Warehouse, Car, Bike, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

type PropertyType = "house" | "apartment" | "land" | "commercial" | "unknown";
type VehicleType = "car" | "motorcycle" | "truck" | "unknown";

interface PlaceholderProps {
  className?: string;
  "aria-label"?: string;
}

export function PropertyPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: PropertyType }) {
  const icons: Record<PropertyType, React.ComponentType<{ className?: string }>> = {
    house: Home,
    apartment: Building,
    land: TreePine,
    commercial: Warehouse,
    unknown: Home,
  };
  const Icon = icons[type] ?? Home;
  const labels: Record<PropertyType, string> = {
    house: "Casa",
    apartment: "Apartamento",
    land: "Terreno",
    commercial: "Comercial",
    unknown: "Imóvel",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function VehiclePlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: VehicleType }) {
  const icons: Record<VehicleType, React.ComponentType<{ className?: string }>> = {
    car: Car,
    motorcycle: Bike,
    truck: Truck,
    unknown: Car,
  };
  const Icon = icons[type] ?? Car;
  const labels: Record<VehicleType, string> = {
    car: "Carro",
    motorcycle: "Moto",
    truck: "Caminhão",
    unknown: "Veículo",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

// Helper to infer type from attributes
export function getPropertyPlaceholderType(attributes: Record<string, unknown>): PropertyType {
  const pt = attributes.property_type as string | undefined;
  if (!pt) return "unknown";
  const normalized = pt.toLowerCase();
  if (normalized.includes("casa") || normalized.includes("sobrado") || normalized.includes("residencial")) return "house";
  if (normalized.includes("apartamento") || normalized.includes("apto") || normalized.includes("condom")) return "apartment";
  if (normalized.includes("terreno") || normalized.includes("lote") || normalized.includes("area")) return "land";
  if (normalized.includes("comercial") || normalized.includes("sala") || normalized.includes("loja") || normalized.includes("galpao")) return "commercial";
  return "unknown";
}

export function getVehiclePlaceholderType(attributes: Record<string, unknown>): VehicleType {
  const vt = attributes.vehicle_type as string | undefined;
  if (!vt) return "unknown";
  const normalized = vt.toLowerCase();
  if (normalized.includes("moto") || normalized.includes("motocicleta")) return "motorcycle";
  if (normalized.includes("caminhao") || normalized.includes("caminhão") || normalized.includes("truck") || normalized.includes("utilitario")) return "truck";
  return "car";
}