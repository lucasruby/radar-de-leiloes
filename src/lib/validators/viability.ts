import { z } from 'zod';

export const viabilityInputSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  desired_discount_pct: z.number().min(0).max(100),
  itbi_pct: z.number().min(0).max(10).optional(),
  registro_cost: z.number().min(0).optional(),
  condominio_debt: z.number().min(0).optional(),
  iptu_debt: z.number().min(0).optional(),
  commission_pct: z.number().min(0).max(20).optional(),
  renovation_cost: z.number().min(0).optional(),
  monthly_rent: z.number().min(0).optional(),
  estimated_resale: z.number().min(0).optional(),
});

export type ViabilityInput = z.infer<typeof viabilityInputSchema>;