import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { readSupabaseConfig } from './PortalConfig';

export async function createSupabaseServerClient() {
  const config = readSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const cookie of cookiesToSet) {
            cookieStore.set(cookie.name, cookie.value, cookie.options);
          }
        } catch {
          // Server Components cannot mutate cookies during render; Middleware/Routes persist them.
        }
      },
    },
  });
}
