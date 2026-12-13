import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';


// Pin the production project so stale build variables cannot redirect a login.
const SUPABASE_URL = import.meta.env.PROD
  ? "https://cnqumztezfufftznrlfm.supabase.co"
  : import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.PROD
  ? "sb_publishable_6fLtp7FeKWoF4RvrnsAdDw_9wJXsdJY"
  : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;


function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith('sb_publishable_') || value.startsWith('sb_secret_');
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    // New Supabase API keys are opaque strings, not bearer JWTs.
    if (isNewSupabaseApiKey(supabaseKey) && headers.get('Authorization') === `Bearer ${supabaseKey}`) {
      headers.delete('Authorization');
    }

    headers.set('apikey', supabaseKey);
    // Run project functions on this site's Worker. Direct auth and REST use Postgres.
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    if (url.origin === SUPABASE_URL && url.pathname.startsWith("/functions/v1/")) {
      const local = window.location.origin + url.pathname + url.search;
      if (input instanceof Request) return fetch(new Request(local, input), { ...init, headers });
      return fetch(local, { ...init, headers });
    }
    return fetch(input, { ...init, headers });
  };
}

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  global: {
    fetch: createSupabaseFetch(SUPABASE_PUBLISHABLE_KEY),
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  }
});
