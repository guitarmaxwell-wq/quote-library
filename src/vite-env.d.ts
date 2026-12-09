/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** "1" = run without the account, everything in this browser (for testing). */
  readonly VITE_LOCAL_ONLY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
