import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

function isValidHttpUrl(url?: string): boolean {
  if (!url) return false;
  return /^https?:\/\/.+/i.test(url.trim());
}

export async function createClient() {
  const cookieStore = await cookies();
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const rawKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const url = isValidHttpUrl(rawUrl)
    ? rawUrl!
    : "https://placeholder.supabase.co";
  const key = rawKey && rawKey.length > 0 ? rawKey : "placeholder-anon-key";

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is ignored.
        }
      },
    },
  });
}
