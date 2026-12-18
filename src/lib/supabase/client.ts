import { createBrowserClient } from "@supabase/ssr";

export function isValidSupabaseUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\/.+/i.test(trimmed) && !trimmed.includes("your-project-id");
}

export function isSupabaseConfigured(): boolean {
  return (
    isValidSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) &&
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.includes("your-supabase-anon-key")
  );
}

export function createClient() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const url = isValidSupabaseUrl(rawUrl)
    ? rawUrl!
    : "https://placeholder.supabase.co";
  const key = rawKey && rawKey.length > 0 ? rawKey : "placeholder-anon-key";

  return createBrowserClient(url, key);
}
