// src/lib/auth.ts
// Autenticação (Supabase Auth, e-mail + senha). A sessão é guardada no
// aparelho, então o login é pedido só uma vez — e o app abre offline.
'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from './supabase';
import { enviarPendencias, limparFila } from './sync';
import { limparDadosLocais } from './storage';

export type EstadoAuth = 'carregando' | 'autenticada' | 'deslogada';

// Bloqueio simples contra tentativas em sequência (o Supabase também limita no servidor)
let falhas = 0;
let bloqueadoAte = 0;

export async function entrar(email: string, senha: string): Promise<{ ok: boolean; erro?: string }> {
  const agora = Date.now();
  if (agora < bloqueadoAte) {
    const seg = Math.ceil((bloqueadoAte - agora) / 1000);
    return { ok: false, erro: `Muitas tentativas. Aguarde ${seg}s e tente de novo.` };
  }
  try {
    const { error } = await getSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });
    if (error) {
      falhas += 1;
      if (falhas >= 3) bloqueadoAte = Date.now() + Math.min(60_000, 5_000 * 2 ** (falhas - 3));
      const semRede = /fetch|network/i.test(error.message);
      return {
        ok: false,
        erro: semRede ? 'Sem conexão com a internet.' : 'E-mail ou senha incorretos.',
      };
    }
    falhas = 0;
    return { ok: true };
  } catch {
    return { ok: false, erro: 'Sem conexão com a internet.' };
  }
}

/**
 * Sai da conta. Tenta enviar antes o que ficou pendente e, ao final, apaga os
 * dados das crianças deste aparelho (privacidade em celular/computador compartilhado).
 */
export async function sair(): Promise<{ ok: boolean; pendente: boolean }> {
  const enviou = await enviarPendencias().catch(() => false);
  try {
    await getSupabase().auth.signOut();
  } catch {
    // offline: a sessão local é apagada mesmo assim
  }
  limparFila();
  limparDadosLocais();
  return { ok: true, pendente: !enviou };
}

export async function getEmailLogado(): Promise<string | null> {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.user.email ?? null;
}

export function useAuth(): EstadoAuth {
  const [estado, setEstado] = useState<EstadoAuth>('carregando');

  useEffect(() => {
    const supabase = getSupabase();
    let ativo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (ativo) setEstado(data.session ? 'autenticada' : 'deslogada');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (ativo) setEstado(sessao ? 'autenticada' : 'deslogada');
    });
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return estado;
}
