"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ScoreGauge, ScoreGaugeHorizontal } from "@/components/lots/score-gauge";
import { Loader2, CheckCircle, AlertCircle, Sun, Moon, Monitor, Link as LinkIcon } from "lucide-react";

export default function UIKitPage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [buttonLoading, setButtonLoading] = useState(false);
  const [inputError, setInputError] = useState(false);

  return (
    <div className="min-h-screen bg-background" data-theme={theme}>
      <header className="border-b sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">UI Kit - Radar de Leilões</h1>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
              {theme === "light" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </Button>
            <span className="text-sm text-muted-foreground">{theme === "light" ? "Light" : "Dark"}</span>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-12">
        {/* Colors */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Cores</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: "Primary", bg: "bg-primary", text: "text-primary-foreground", hover: "hover:bg-primary/90" },
              { name: "Secondary", bg: "bg-secondary", text: "text-secondary-foreground", hover: "hover:bg-secondary/80" },
              { name: "Accent", bg: "bg-accent", text: "text-accent-foreground", hover: "hover:bg-accent/90" },
              { name: "Destructive", bg: "bg-destructive", text: "text-destructive-foreground", hover: "hover:bg-destructive/90" },
              { name: "Muted", bg: "bg-muted", text: "text-muted-foreground", hover: "hover:bg-muted/80" },
              { name: "Warning", bg: "bg-warning", text: "text-warning-foreground", hover: "hover:bg-warning/90" },
              { name: "Card", bg: "bg-card", text: "text-card-foreground", hover: "", border: "border" },
              { name: "Background", bg: "bg-background", text: "text-foreground", hover: "", border: "border" },
            ].map((color) => (
              <div key={color.name} className={cn("rounded-lg p-6", color.bg, color.text, color.border)}>
                <div className="text-sm font-medium mb-2">{color.name}</div>
                <div className="flex items-center gap-2 text-xs opacity-70">
                  <span>bg</span>
                  <span>text</span>
                  {color.hover && <span>{color.hover.replace("hover:", "")}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Buttons */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Botões</h2>
          <div className="space-y-8">
            <div>
              <h3 className="mb-4 text-lg font-semibold">Variantes</h3>
              <div className="flex flex-wrap gap-4">
                <Button variant="default">Default</Button>
                <Button variant="destructive">Destructive</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="link">Link</Button>
                <Button variant="success">Success</Button>
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-semibold">Tamanhos</h3>
              <div className="flex items-center gap-4">
                <Button size="sm">Small</Button>
                <Button size="default">Default</Button>
                <Button size="lg">Large</Button>
                <Button size="xl">XLarge</Button>
                <Button size="icon"><Loader2 className="h-4 w-4" /></Button>
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-lg font-semibold">Estados</h3>
              <div className="flex flex-wrap gap-4">
                <Button>Normal</Button>
                <Button disabled>Disabled</Button>
                <Button onClick={() => { setButtonLoading(true); setTimeout(() => setButtonLoading(false), 2000); }} loading={buttonLoading}>
                  Loading
                </Button>
                <Button variant="link">As Link</Button>
              </div>
            </div>
          </div>
        </section>

        {/* Inputs */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Inputs</h2>
          <div className="grid gap-6 sm:grid-cols-2 max-w-2xl">
            <Input label="Email" type="email" placeholder="seu@email.com" />
            <Input label="Senha" type="password" placeholder="••••••••" />
            <Input label="Com erro" error="Este campo é obrigatório" placeholder="Tente enviar vazio" />
            <Input label="Com helper" helperText="Mínimo 8 caracteres" placeholder="Digite algo" />
            <Input label="Disabled" disabled placeholder="Não editável" />
            <Input label="Com valor" defaultValue="Valor pré-preenchido" />
          </div>
        </section>

        {/* Badges */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Badges</h2>
          <div className="space-y-6">
            <div>
              <h3 className="mb-4 text-lg font-semibold">Variantes</h3>
              <div className="flex flex-wrap gap-3">
                <Badge variant="default">Default</Badge>
                <Badge variant="secondary">Secondary</Badge>
                <Badge variant="destructive">Destructive</Badge>
                <Badge variant="outline">Outline</Badge>
                <Badge variant="success">Success</Badge>
                <Badge variant="warning">Warning</Badge>
                <Badge variant="info">Info</Badge>
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Tamanhos</h3>
              <div className="flex items-center gap-3">
                <Badge size="sm">Small</Badge>
                <Badge size="default">Default</Badge>
                <Badge size="lg">Large</Badge>
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Interativos</h3>
              <div className="flex flex-wrap gap-3">
                <Badge variant="outline" onClick={() => alert("Clicked!")}>Clicável</Badge>
                <Badge variant="outline">Removível <XCircle className="ml-1 h-3 w-3" /></Badge>
              </div>
            </div>
          </div>
        </section>

        {/* Cards */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Cards</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Card Básico</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Conteúdo do card com título e descrição.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Card com Footer</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">Card com ações no rodapé.</p>
              </CardContent>
              <div className="flex items-center justify-end gap-2 border-t pt-4">
                <Button variant="ghost" size="sm">Cancelar</Button>
                <Button size="sm">Confirmar</Button>
              </div>
            </Card>
          </div>
        </section>

        {/* Skeletons */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Skeletons (Loading)</h2>
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Skeleton className="h-32 w-full rounded-lg" />
              <Skeleton className="h-32 w-full rounded-lg" />
              <Skeleton className="h-32 w-full rounded-lg" />
            </div>
            <div className="space-y-4 max-w-md">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <div className="flex gap-4">
                <Skeleton className="h-10 w-24" />
                <Skeleton className="h-10 w-24" />
              </div>
            </div>
            <Card>
              <CardHeader>
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-64" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Empty States */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Empty States</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <EmptyState
              icon="search"
              title="Nenhum resultado"
              description="Tente alterar os filtros ou busque por outro termo."
              action={{ label: "Limpar filtros", onClick: () => alert("Limpar"), variant: "outline" }}
            />
            <EmptyState
              icon="filter"
              title="Filtros muito restritivos"
              description="Nenhum lote corresponde aos filtros selecionados."
              action={{ label: "Remover filtros", onClick: () => alert("Remover"), variant: "default" }}
            />
            <EmptyState
              icon="lot"
              title="Nenhum lote cadastrado"
              description="O seed ainda não foi executado ou não há lotes no banco."
            />
            <EmptyState
              icon="property"
              title="Nenhum imóvel encontrado"
              description="Busque por veículos ou ajuste os filtros."
              action={{ label: "Ver veículos", onClick: () => alert("Veículos"), variant: "ghost" }}
            />
          </div>
        </section>

        {/* Score Gauge */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Score Gauge (Nota de Oportunidade)</h2>
          <div className="space-y-8">
            <div>
              <h3 className="mb-4 text-lg font-semibold">Circular (tamanhos)</h3>
              <div className="flex flex-wrap items-center justify-center gap-8">
                <ScoreGauge score={92} verdict="recommend" size="sm" />
                <ScoreGauge score={75} verdict="recommend" size="md" />
                <ScoreGauge score={55} verdict="caution" size="lg" />
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Todos os vereditos (md)</h3>
              <div className="flex flex-wrap items-center justify-center gap-8">
                <ScoreGauge score={90} verdict="recommend" size="md" />
                <ScoreGauge score={65} verdict="caution" size="md" />
                <ScoreGauge score={30} verdict="avoid" size="md" />
              </div>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold">Horizontal (compacto)</h3>
              <div className="space-y-4 max-w-xl">
                <ScoreGaugeHorizontal score={85} verdict="recommend" />
                <ScoreGaugeHorizontal score={60} verdict="caution" />
                <ScoreGaugeHorizontal score={25} verdict="avoid" />
              </div>
            </div>
          </div>
        </section>

        {/* Typography */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Tipografia</h2>
          <div className="space-y-6 max-w-3xl">
            <div className="space-y-2 p-4 bg-muted/50 rounded-lg">
              <h1 className="text-4xl font-bold">Heading 1 - text-4xl font-bold</h1>
              <h2 className="text-3xl font-bold">Heading 2 - text-3xl font-bold</h2>
              <h3 className="text-2xl font-semibold">Heading 3 - text-2xl font-semibold</h3>
              <h4 className="text-xl font-semibold">Heading 4 - text-xl font-semibold</h4>
              <h5 className="text-lg font-medium">Heading 5 - text-lg font-medium</h5>
              <h6 className="text-base font-medium">Heading 6 - text-base font-medium</h6>
            </div>
            <div className="space-y-2 p-4 bg-muted/50 rounded-lg">
              <p className="text-lg">Large text - text-lg</p>
              <p className="text-base">Base text - text-base (padrão)</p>
              <p className="text-sm text-muted-foreground">Small muted - text-sm text-muted-foreground</p>
              <p className="text-xs text-muted-foreground">Extra small - text-xs text-muted-foreground</p>
            </div>
            <div className="space-y-2 p-4 bg-muted/50 rounded-lg">
              <p className="font-light">Font light</p>
              <p className="font-normal">Font normal</p>
              <p className="font-medium">Font medium</p>
              <p className="font-semibold">Font semibold</p>
              <p className="font-bold">Font bold</p>
            </div>
          </div>
        </section>

        {/* Spacing */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Espaçamento (space scale)</h2>
          <div className="flex flex-wrap items-end gap-4">
            {[0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((size) => (
              <div key={size} className="flex flex-col items-center gap-1">
                <div className={cn("h-4 bg-primary rounded", `w-${size}`)} />
                <span className="text-xs text-muted-foreground">space-{size}</span>
                <span className="text-xs text-muted-foreground">{size * 4}px</span>
              </div>
            ))}
          </div>
        </section>

        {/* Border Radius */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Bordas (Border Radius)</h2>
          <div className="flex flex-wrap items-center gap-4">
            {["none", "sm", "md", "lg", "xl", "2xl", "full"].map((radius) => (
              <div key={radius} className="flex flex-col items-center gap-2">
                <div className={cn("w-16 h-16 bg-primary rounded", `rounded-${radius}`)} />
                <span className="text-xs text-muted-foreground">rounded-{radius}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Shadows */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">Sombras</h2>
          <div className="flex flex-wrap items-center gap-6">
            {["sm", "md", "lg", "xl"].map((shadow) => (
              <div key={shadow} className="flex flex-col items-center gap-2">
                <div className={cn("w-24 h-24 bg-card rounded-lg", `shadow-${shadow}`)} />
                <span className="text-xs text-muted-foreground">shadow-{shadow}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>UI Kit - Radar de Leilões • Design tokens em <code>src/lib/tokens.ts</code></p>
        </div>      </footer>
    </div>
  );
}

// Helper para cn no client
import { cn } from "@/lib/utils";
import { Mail, Lock, XCircle } from "lucide-react";