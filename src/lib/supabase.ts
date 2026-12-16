import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Supabase project URL and publishable key are public client configuration.
const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL || 'https://cvrmqtzjqhrqenszvznm.supabase.co'
).trim();
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_lVJ8T_18W8tcM4OiDT9lTA_0byyIeB9'
).trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
