export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://illvqqqhcvjcxhvrebqi.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY: string =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  'sb_publishable_OLWl1OoJrYTEwHSo-AGDnA_DSg5lMK1';

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL.trim() && SUPABASE_PUBLISHABLE_KEY.trim());
}
