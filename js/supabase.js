import { createClient } from "https://esm.sh/@supabase/supabase-js@2.121.0";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const isConfigured =
  SUPABASE_URL &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_URL.includes("TU_SUPABASE_URL") &&
  !SUPABASE_ANON_KEY.includes("TU_SUPABASE_ANON_KEY");

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

export function getFinalPriceClp(priceClp, discountPercent = 0) {
  const cleanDiscount = Math.max(0, Math.min(90, Number(discountPercent) || 0));
  return Math.round(Number(priceClp || 0) * (1 - cleanDiscount / 100));
}

export function formatClp(amount) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}
