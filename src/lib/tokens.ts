// Design Tokens - Fonte única de verdade para design
// tailwind.config.ts e globals.css derivam deste arquivo.

export const tokens = {
  // Cores (HSL para compatibilidade com shadcn/ui e dark mode)
  colors: {
    // Base
    background: "0 0% 100%",
    foreground: "222.2 84% 4.9%",

    // Primary - Azul confiança (leilões, instituições)
    primary: "214 84% 35%",
    "primary-foreground": "0 0% 100%",
    "primary-hover": "214 84% 30%",
    "primary-light": "214 84% 93%",

    // Secondary - Cinza neutro
    secondary: "210 40% 96.1%",
    "secondary-foreground": "222.2 47.4% 11.2%",
    "secondary-hover": "210 40% 90%",

    // Muted
    muted: "210 40% 96.1%",
    "muted-foreground": "215.4 16.3% 46.9%",

    // Accent - Verde oportunidade
    accent: "142 71% 45%",
    "accent-foreground": "0 0% 100%",
    "accent-hover": "142 71% 40%",
    "accent-light": "142 71% 93%",

    // Destructive - Vermelho alerta
    destructive: "0 84.2% 60.2%",
    "destructive-foreground": "0 0% 100%",
    "destructive-hover": "0 84.2% 55%",
    "destructive-light": "0 84% 93%",

    // Warning - Amarelo atenção
    warning: "45 93% 47%",
    "warning-foreground": "0 0% 100%",
    "warning-light": "45 93% 93%",

    // Border / Input / Ring
    border: "214.3 31.8% 91.4%",
    input: "214.3 31.8% 91.4%",
    ring: "214 84% 35%",

    // Card / Popover
    card: "0 0% 100%",
    "card-foreground": "222.2 84% 4.9%",
    popover: "0 0% 100%",
    "popover-foreground": "222.2 84% 4.9%",

    // Score colors (para ScoreGauge)
    score: {
      excellent: "142 71% 45%",   // verde 80-100
      good: "142 69% 52%",        // verde claro 60-79
      fair: "45 93% 47%",         // amarelo 40-59
      poor: "25 95% 53%",         // laranja 20-39
      critical: "0 84% 60%",      // vermelho 0-19
    },
  },

  // Tipografia
  fonts: {
    sans: "Inter, system-ui, -apple-system, sans-serif",
    mono: "JetBrains Mono, Fira Code, monospace",
  },

  fontSizes: {
    xs: "0.75rem",    // 12px
    sm: "0.875rem",   // 14px
    base: "1rem",     // 16px
    lg: "1.125rem",   // 18px
    xl: "1.25rem",    // 20px
    "2xl": "1.5rem",  // 24px
    "3xl": "1.875rem", // 30px
    "4xl": "2.25rem", // 36px
  },

  fontWeights: {
    normal: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },

  lineHeights: {
    tight: "1.25",
    normal: "1.5",
    relaxed: "1.75",
  },

  // Espaçamento (base 4px)
  space: {
    0: "0",
    1: "0.25rem",  // 4px
    2: "0.5rem",   // 8px
    3: "0.75rem",  // 12px
    4: "1rem",     // 16px
    5: "1.25rem",  // 20px
    6: "1.5rem",   // 24px
    8: "2rem",     // 32px
    10: "2.5rem",  // 40px
    12: "3rem",    // 48px
    16: "4rem",    // 64px
  },

  // Bordas
  radii: {
    none: "0",
    sm: "0.25rem",   // 4px
    md: "0.375rem",  // 6px
    lg: "0.5rem",    // 8px
    xl: "0.75rem",   // 12px
    "2xl": "1rem",   // 16px
    full: "9999px",
  },

  // Sombras
  shadows: {
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
    focus: "0 0 0 2px hsl(var(--ring))",
  },

  // Transições
  transitions: {
    fast: "150ms ease",
    normal: "200ms ease",
    slow: "300ms ease",
  },

  // Breakpoints
  breakpoints: {
    sm: "640px",
    md: "768px",
    lg: "1024px",
    xl: "1280px",
    "2xl": "1536px",
  },

  // Z-index
  zIndex: {
    dropdown: "100",
    sticky: "200",
    modal: "300",
    popover: "400",
    tooltip: "500",
    toast: "600",
  },
} as const;

// Tipo derivado para uso em componentes
export type Tokens = typeof tokens;

// Helper para gerar classes Tailwind arbitrárias a partir dos tokens
export function tokenToCssVar(path: string): string {
  return `hsl(var(--${path.replace(/\./g, "-")}))`;
}

// Exporta cores planas para tailwind.config.ts
export const flatColors = {
  background: tokens.colors.background,
  foreground: tokens.colors.foreground,
  primary: tokens.colors.primary,
  "primary-foreground": tokens.colors["primary-foreground"],
  secondary: tokens.colors.secondary,
  "secondary-foreground": tokens.colors["secondary-foreground"],
  muted: tokens.colors.muted,
  "muted-foreground": tokens.colors["muted-foreground"],
  accent: tokens.colors.accent,
  "accent-foreground": tokens.colors["accent-foreground"],
  destructive: tokens.colors.destructive,
  "destructive-foreground": tokens.colors["destructive-foreground"],
  border: tokens.colors.border,
  input: tokens.colors.input,
  ring: tokens.colors.ring,
  card: tokens.colors.card,
  "card-foreground": tokens.colors["card-foreground"],
  popover: tokens.colors.popover,
  "popover-foreground": tokens.colors["popover-foreground"],
};