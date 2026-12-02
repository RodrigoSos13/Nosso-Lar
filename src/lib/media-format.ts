export const variants = { thumb: 480, card: 900, full: 1920, social: 1200 } as const;
export type Variant = keyof typeof variants;
export const variantNames = ["thumb", "card", "full", "social"] as const;
export const variantLimits = {
  thumb: 110_000,
  card: 340_000,
  full: 1_050_000,
  social: 360_000,
} as const;
export const maxUpload = 16 + Object.values(variantLimits).reduce((sum, max) => sum + max, 0);
export const mediaKey = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const photoObject = (id: string, variant: Variant) => `photos/${id}/${variant}.jpg`;
