// src/lib/supabase.ts
// Cliente Supabase — sincronização na nuvem do Controle AEE.
//
// A URL e a chave "publishable" abaixo são públicas por design (é assim que
// apps Supabase funcionam). A proteção dos dados NÃO depende delas: as
// tabelas têm RLS negando todo acesso direto, e a única porta de entrada são
// as funções sync_pull/sync_aplicar, que exigem LOGIN REAL (Supabase Auth) de
// um e-mail autorizado (tabela `acesso`). Veja supabase/migrations/002_auth_real.sql.
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://pavkftsftmugmzpytebo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_0P7qIspyrA3WQMeZDwOK_g_cMUuC5Mj';

let cliente: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!cliente) {
    cliente = createClient(SUPABASE_URL, SUPABASE_KEY, {
      // A sessão fica salva no aparelho: a usuária entra uma vez e o app
      // continua logado (inclusive offline) até ela sair.
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  }
  return cliente;
}
