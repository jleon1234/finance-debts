export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const hayConfig = Boolean(SUPABASE_URL && SUPABASE_KEY);
// Sin claves de Supabase, solo en tu computadora: la app abre sin login para poder verla.
export const modoDemo = !hayConfig && process.env.NODE_ENV === "development";
