/**
 * No-op Supabase client stub used ONLY during build-time SSR prerendering.
 * Client bundles always use the real `@/integrations/supabase/client` module.
 * Public pages only invoke Supabase inside browser-only effects/submit handlers,
 * so stubbing during SSR avoids needing runtime secrets or timers at build time.
 */
const noopResult = Promise.resolve({ data: null, error: null });

const chain: Record<string, unknown> = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "then") return noopResult.then.bind(noopResult);
      return () => chain;
    },
  },
);

export const supabase = {
  from: () => chain,
  rpc: () => noopResult,
  functions: {
    invoke: () => noopResult,
  },
  auth: {
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
};
