import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import defaultConfig from '../../../supabase-config.json';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const envPublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
)?.trim();

export const SUPABASE_URL = envUrl || defaultConfig.url;
export const SUPABASE_PROJECT_REF = defaultConfig.projectRef;
export const SUPABASE_PUBLISHABLE_KEY = envPublishableKey || defaultConfig.publishableKey;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // Implicit flow avoids cross-tab PKCE code_verifier loss when Google Sign-In opens from a preview iframe into a new tab
    flowType: 'implicit',
  },
});
