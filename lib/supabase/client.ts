import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

export const crearClienteNavegador = () => createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
