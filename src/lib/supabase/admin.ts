import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "./config";

const apiKeyOnlyFetch: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers);
  headers.delete("authorization");

  return fetch(input, { ...init, headers });
};

export function createPrivilegedSupabaseClient() {
  const config = getPublicSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!config || !secretKey) return null;

  return createClient(config.url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      fetch: apiKeyOnlyFetch,
    },
  });
}
