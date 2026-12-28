import { z } from "zod";

export const CATEGORY_IDS = [
  "lib-history",
  "lib-geography",
  "football",
  "lib-proverbs",
  "lib-cuisine",
  "art-nostalgia",
  "general",
  "islamic",
  "science-tech",
  "landmarks-pictures",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const categoryIdSchema = z.enum(CATEGORY_IDS);
