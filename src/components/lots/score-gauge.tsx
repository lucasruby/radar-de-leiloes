"use client";

import { cn } from "@/lib/utils";

interface ScoreGaugeProps {
  score: number; // 0-100
  verdict: "recommend" | "caution" | "avoid";
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: { outer: "h-16 w-16", inner: "h-12 w-12", text: "text-xl", label: "text-xs" },
  md: { outer: "h-24 w-24", inner: "h-18 w-18", text: "text-2xl", label: "text-sm" },
  lg: { outer: "h-32 w-32", inner: "h-26 w-26", text: "text-3xl", label: "text-base" },
};

const verdictLabels = {
  recommend: "Recomendado",
  caution: "Atenção",
  avoid: "Não recomendado",
};

const verdictColors = {
  recommend: "text-green-600 dark:text-green-400",
  caution: "text-yellow-600 dark:text-yellow-400",
  avoid: "text-red-600 dark:text-red-400",
};

const verdictBgColors = {
  recommend: "bg-green-100 dark:bg-green-900/30",
  caution: "bg-yellow-100 dark:bg-yellow-900/30",
  avoid: "bg-red-100 dark:bg-red-900/30",
};

export function ScoreGauge({
  score,
  verdict,
  size = "md",
  showLabel = true,
  className,
}: ScoreGaugeProps) {
  const sizes = sizeClasses[size];
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  // Determine color based on score
  const getScoreColor = (s: number) => {
    if (s >= 80) return "text-green-600 dark:text-green-400";
    if (s >= 60) return "text-green-500 dark:text-green-400";
    if (s >= 40) return "text-yellow-600 dark:text-yellow-400";
    if (s >= 20) return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  const getStrokeColor = (s: number) => {
    if (s >= 80) return "stroke-green-500";
    if (s >= 60) return "stroke-green-400";
    if (s >= 40) return "stroke-yellow-500";
    if (s >= 20) return "stroke-orange-500";
    return "stroke-red-500";
  };

  const strokeDashoffset = 100 - clampedScore; // 0-100 circumference

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div className="relative" aria-label={`Nota de oportunidade: ${clampedScore} de 100`}>
        <svg className={cn(sizes.outer, "transform -rotate-90")} viewBox="0 0 100 100">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-muted-foreground/20"
            aria-hidden="true"
          />
          {/* Progress circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray="283"
            strokeDashoffset={strokeDashoffset}
            className={cn(getStrokeColor(clampedScore), "transition-all duration-1000 ease-out")}
            style={{ strokeDasharray: "283", strokeDashoffset }}
            aria-hidden="true"
          />
        </svg>
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center",
            sizes.inner
          )}
        >
          <span className={cn(sizes.text, "font-bold", getScoreColor(clampedScore))}>
            {clampedScore}
          </span>
        </div>
      </div>

      {showLabel && (
        <div className="text-center">
          <p className={cn(sizes.label, "font-medium", verdictColors[verdict])}>
            {verdictLabels[verdict]}
          </p>
          <p className={cn(sizes.label, "text-muted-foreground")}>
            Nota de oportunidade
          </p>
        </div>
      )}

      {/* Verdict badge */}
      <span
        className={cn(
          "px-2 py-1 rounded-full text-xs font-semibold",
          verdictBgColors[verdict],
          verdictColors[verdict]
        )}
      >
        {verdictLabels[verdict]}
      </span>
    </div>
  );
}

// Horizontal variant for compact spaces
interface ScoreGaugeHorizontalProps {
  score: number;
  verdict: "recommend" | "caution" | "avoid";
  showLabel?: boolean;
  className?: string;
}

export function ScoreGaugeHorizontal({
  score,
  verdict,
  showLabel = true,
  className,
}: ScoreGaugeHorizontalProps) {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));

  const getScoreColor = (s: number) => {
    if (s >= 80) return "bg-green-500";
    if (s >= 60) return "bg-green-400";
    if (s >= 40) return "bg-yellow-500";
    if (s >= 20) return "bg-orange-500";
    return "bg-red-500";
  };

  const verdictLabels = {
    recommend: "Recomendado",
    caution: "Atenção",
    avoid: "Não recomendado",
  };

  const verdictColors = {
    recommend: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    caution: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
    avoid: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  };

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex-1 max-w-xs">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-foreground">
            Nota de oportunidade
          </span>
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-xs font-semibold",
              verdictColors[verdict]
            )}
          >
            {verdictLabels[verdict]}
          </span>
        </div>
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all duration-1000 ease-out", getScoreColor(clampedScore))}
            style={{ width: `${clampedScore}%` }}
            role="progressbar"
            aria-valuenow={clampedScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Nota de oportunidade: ${clampedScore}%`}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
          <span>0</span>
          <span className="font-medium text-foreground">{clampedScore}</span>
          <span>100</span>
        </div>
      </div>
    </div>
  );
}