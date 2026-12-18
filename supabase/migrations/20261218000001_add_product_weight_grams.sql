-- Add weight_grams column to public.products for weight-based shipping calculation
-- Safe & idempotent: defaults to 250g for existing products without weight_grams
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS weight_grams INTEGER NOT NULL DEFAULT 250;

COMMENT ON COLUMN public.products.weight_grams IS 'Parcel weight of a single unit in grams used for Surface & Fast Air shipping rate calculation.';
