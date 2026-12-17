// src/lib/auth.ts
// Autenticação (Supabase Auth, e-mail + senha). A sessão é guardada no
// aparelho, então o login é pedido só uma vez — e o app abre offline.
'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from './supabase';
import { enviarPendencias, limparFila, temPendencias } from './sync';
import { limparDadosLocais } from './storage';

export type EstadoAuth = 'carregando' | 'autenticada' | 'deslogada';

// Bloqueio simples contra tentativas em sequência (o Supabase também limita no servidor)
let falhas = 0;
let bloqueadoAte = 0;

// Conta única da psicóloga: o e-mail é interno (nunca é digitado nem recebe mensagens).
export const EMAIL_ACESSO = 'rafaela@controle-aee.app';

export async function entrar(senha: string): Promise<{ ok: boolean; erro?: string }> {
  const agora = Date.now();
  if (agora < bloqueadoAte) {
    const seg = Math.ceil((bloqueadoAte - agora) / 1000);
    return { ok: false, erro: `Muitas tentativas. Aguarde ${seg}s e tente de novo.` };
  }
  try {
    const { error } = await getSupabase().auth.signInWithPassword({
      email: EMAIL_ACESSO,
      password: senha,
    });
    if (error) {
      falhas += 1;
      if (falhas >= 3) bloqueadoAte = Date.now() + Math.min(60_000, 5_000 * 2 ** (falhas - 3));
      const semRede = /fetch|network/i.test(error.message);
      return {
        ok: false,
        erro: semRede ? 'Sem conexão com a internet.' : 'Senha incorreta.',
      };
    }
    falhas = 0;
    return { ok: true };
  } catch {
    return { ok: false, erro: 'Sem conexão com a internet.' };
  }
}

/**
 * Sai da conta SEM PERDER DADOS: só apaga o que está neste aparelho depois de
 * confirmar que tudo já foi para a nuvem. Se algo não subiu (sem internet),
 * cancela e avisa — os dados continuam salvos aqui.
 */
export async function sair(): Promise<{ ok: boolean; motivo?: string }> {
  await enviarPendencias().catch(() => false);
  if (temPendencias()) {
    return { ok: false, motivo: 'Há alterações que ainda não foram enviadas à nuvem. Conecte-se à internet e tente de novo — nada foi apagado.' };
  }
  try {
    await getSupabase().auth.signOut();
  } catch {
    // offline: a sessão local é apagada mesmo assim
  }
  limparFila();
  limparDadosLocais();
  return { ok: true };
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
