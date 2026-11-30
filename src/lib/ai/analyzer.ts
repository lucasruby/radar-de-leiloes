import { analyzeEdital as unifiedAnalyzeEdital, type AnalyzeEditalOutput } from "./analyzer-unified";

/**
 * @deprecated Use `analyzer-unified.ts` directly for new code.
 * This wrapper maintains backward compatibility with existing imports.
 */
export async function analyzeEdital(input: Parameters<typeof unifiedAnalyzeEdital>[0]): Promise<AnalyzeEditalOutput> {
  return unifiedAnalyzeEdital(input);
}

// Re-export types for backward compatibility
export type { AnalyzeEditalInput } from "./analyzer-unified";