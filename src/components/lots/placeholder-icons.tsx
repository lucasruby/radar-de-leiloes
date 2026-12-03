"use client";

import {
  Home,
  Building,
  TreePine,
  Warehouse,
  Car,
  Bike,
  Truck,
  Smartphone,
  Gem,
  Sofa,
  Dumbbell,
  Watch,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";

type PropertyType = "house" | "apartment" | "land" | "commercial" | "unknown";
type VehicleType = "car" | "motorcycle" | "truck" | "unknown";
type ElectronicsType = "smartphone" | "laptop" | "tv" | "console" | "unknown";
type JewelryType = "ring" | "necklace" | "watch" | "unknown";
type FurnitureType = "sofa" | "table" | "bed" | "wardrobe" | "unknown";
type SportsType = "bike" | "weights" | "equipment" | "unknown";
type WatchesType = "mechanical" | "quartz" | "smartwatch" | "unknown";
type OtherType = "unknown";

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

export function ElectronicsPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: ElectronicsType }) {
  const icons: Record<ElectronicsType, React.ComponentType<{ className?: string }>> = {
    smartphone: Smartphone,
    laptop: Smartphone,
    tv: Smartphone,
    console: Smartphone,
    unknown: Smartphone,
  };
  const Icon = icons[type] ?? Smartphone;
  const labels: Record<ElectronicsType, string> = {
    smartphone: "Smartphone",
    laptop: "Notebook",
    tv: "TV",
    console: "Console",
    unknown: "Eletrônico",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function JewelryPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: JewelryType }) {
  const icons: Record<JewelryType, React.ComponentType<{ className?: string }>> = {
    ring: Gem,
    necklace: Gem,
    watch: Watch,
    unknown: Gem,
  };
  const Icon = icons[type] ?? Gem;
  const labels: Record<JewelryType, string> = {
    ring: "Anel",
    necklace: "Colar",
    watch: "Relógio",
    unknown: "Joia",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function FurniturePlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: FurnitureType }) {
  const icons: Record<FurnitureType, React.ComponentType<{ className?: string }>> = {
    sofa: Sofa,
    table: Sofa,
    bed: Sofa,
    wardrobe: Sofa,
    unknown: Sofa,
  };
  const Icon = icons[type] ?? Sofa;
  const labels: Record<FurnitureType, string> = {
    sofa: "Sofá",
    table: "Mesa",
    bed: "Cama",
    wardrobe: "Guarda-roupa",
    unknown: "Móvel",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function SportsPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: SportsType }) {
  const icons: Record<SportsType, React.ComponentType<{ className?: string }>> = {
    bike: Bike,
    weights: Dumbbell,
    equipment: Dumbbell,
    unknown: Dumbbell,
  };
  const Icon = icons[type] ?? Dumbbell;
  const labels: Record<SportsType, string> = {
    bike: "Bicicleta",
    weights: "Pesos",
    equipment: "Equipamento",
    unknown: "Esportivo",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function WatchesPlaceholder({ type = "unknown", className, "aria-label": ariaLabel }: PlaceholderProps & { type?: WatchesType }) {
  const icons: Record<WatchesType, React.ComponentType<{ className?: string }>> = {
    mechanical: Watch,
    quartz: Watch,
    smartwatch: Watch,
    unknown: Watch,
  };
  const Icon = icons[type] ?? Watch;
  const labels: Record<WatchesType, string> = {
    mechanical: "Mecânico",
    quartz: "Quartzo",
    smartwatch: "Smartwatch",
    unknown: "Relógio",
  };

  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? `Placeholder: ${labels[type]}`}>
      <Icon className="h-24 w-24" aria-hidden="true" />
    </div>
  );
}

export function OtherPlaceholder({ className, "aria-label": ariaLabel }: PlaceholderProps) {
  return (
    <div className={cn("flex items-center justify-center text-muted-foreground/30", className)} role="img" aria-label={ariaLabel ?? "Placeholder: Outros"}>
      <Package className="h-24 w-24" aria-hidden="true" />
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

export function getElectronicsPlaceholderType(attributes: Record<string, unknown>): ElectronicsType {
  const et = attributes.electronics_type as string | undefined;
  if (!et) return "unknown";
  const normalized = et.toLowerCase();
  if (normalized.includes("smartphone") || normalized.includes("celular") || normalized.includes("iphone")) return "smartphone";
  if (normalized.includes("notebook") || normalized.includes("laptop") || normalized.includes("macbook")) return "laptop";
  if (normalized.includes("tv") || normalized.includes("televis")) return "tv";
  if (normalized.includes("console") || normalized.includes("playstation") || normalized.includes("xbox") || normalized.includes("nintendo")) return "console";
  return "unknown";
}

export function getJewelryPlaceholderType(attributes: Record<string, unknown>): JewelryType {
  const jt = attributes.jewelry_type as string | undefined;
  if (!jt) return "unknown";
  const normalized = jt.toLowerCase();
  if (normalized.includes("anel")) return "ring";
  if (normalized.includes("colar") || normalized.includes("cordao")) return "necklace";
  if (normalized.includes("relogio") || normalized.includes("relógio")) return "watch";
  return "unknown";
}

export function getFurniturePlaceholderType(attributes: Record<string, unknown>): FurnitureType {
  const ft = attributes.furniture_type as string | undefined;
  if (!ft) return "unknown";
  const normalized = ft.toLowerCase();
  if (normalized.includes("sofa") || normalized.includes("sofá")) return "sofa";
  if (normalized.includes("mesa")) return "table";
  if (normalized.includes("cama")) return "bed";
  if (normalized.includes("guarda") || normalized.includes("armario")) return "wardrobe";
  return "unknown";
}

export function getSportsPlaceholderType(attributes: Record<string, unknown>): SportsType {
  const st = attributes.sports_type as string | undefined;
  if (!st) return "unknown";
  const normalized = st.toLowerCase();
  if (normalized.includes("bicicleta") || normalized.includes("bike")) return "bike";
  if (normalized.includes("peso") || normalized.includes("haltere") || normalized.includes("academia")) return "weights";
  return "equipment";
}

export function getWatchesPlaceholderType(attributes: Record<string, unknown>): WatchesType {
  const wt = attributes.watch_type as string | undefined;
  if (!wt) return "unknown";
  const normalized = wt.toLowerCase();
  if (normalized.includes("mecanico") || normalized.includes("mecânico") || normalized.includes("automatico")) return "mechanical";
  if (normalized.includes("quartzo") || normalized.includes("quartz")) return "quartz";
  if (normalized.includes("smartwatch") || normalized.includes("apple watch")) return "smartwatch";
  return "unknown";
}

// Main function to get the right placeholder component and type
export function getPlaceholderForAssetType(
  assetType: string,
  attributes: Record<string, unknown>
): { component: React.ComponentType<any>; type: string } {
  switch (assetType) {
    case "property":
      return { component: PropertyPlaceholder, type: getPropertyPlaceholderType(attributes) };
    case "vehicle":
      return { component: VehiclePlaceholder, type: getVehiclePlaceholderType(attributes) };
    case "electronics":
      return { component: ElectronicsPlaceholder, type: getElectronicsPlaceholderType(attributes) };
    case "jewelry":
      return { component: JewelryPlaceholder, type: getJewelryPlaceholderType(attributes) };
    case "furniture":
      return { component: FurniturePlaceholder, type: getFurniturePlaceholderType(attributes) };
    case "sports":
      return { component: SportsPlaceholder, type: getSportsPlaceholderType(attributes) };
    case "watches":
      return { component: WatchesPlaceholder, type: getWatchesPlaceholderType(attributes) };
    case "other":
      return { component: OtherPlaceholder, type: "unknown" };
    default:
      return { component: OtherPlaceholder, type: "unknown" };
  }
}