// src/lib/sync.ts
// Sincronização automática offline-first com o Supabase.
//
// A sync só roda com a usuária LOGADA (Supabase Auth). A proteção real é feita
// no servidor: as funções sync_pull/sync_aplicar recusam quem não for um
// e-mail autorizado (veja supabase/migrations/002_auth_real.sql).
//
// Fluxo:
//  1. App abre → sincronizarInicial() → envia pendências locais → puxa da nuvem
//  2. Se a nuvem está vazia e temos dados locais → sobe os dados locais
//  3. Se a nuvem tem dados → substitui o cache local (os dados da nuvem vencem)
//  4. Toda mutação local é imediatamente replicada na nuvem
//  5. Sem internet → app funciona 100% offline; a fila é enviada quando voltar
import { getSupabase } from './supabase';
import * as storage from './storage';
import type { Crianca, Sessao, Evolucao, Reuniao, Observacao } from '@/types';

const CHAVE_FILA = 'controle-aee:fila-sync';
const CHAVE_TEMA = 'tema-controle-aee';
const CHAVE_CORES = 'controle-aee:cores';
const CHAVE_PASTAS = 'controle-aee:pastas';
export const EVENTO_PREFS = 'controle-aee:prefs-da-nuvem';

interface OpSync {
  tipo: 'upsert' | 'delete';
  tabela: 'criancas' | 'sessoes' | 'evolucoes' | 'reunioes' | 'observacoes' | 'preferencias';
  id: string;
  dados?: unknown;
}

interface DadosNuvem {
  criancas: Crianca[];
  sessoes: Sessao[];
  evolucoes: Evolucao[];
  reunioes: Reuniao[];
  observacoes?: Observacao[];
  preferencias: Record<string, unknown> | null;
}

async function logada(): Promise<boolean> {
  try {
    const { data } = await getSupabase().auth.getSession();
    return !!data.session;
  } catch {
    return false;
  }
}

// ── Fila persistida ──────────────────────────────────────────────────────────
function lerFila(): OpSync[] {
  try {
    const raw = window.localStorage.getItem(CHAVE_FILA);
    const fila = raw ? JSON.parse(raw) : [];
    return Array.isArray(fila) ? fila : [];
  } catch {
    return [];
  }
}

function salvarFila(fila: OpSync[]) {
  try {
    window.localStorage.setItem(CHAVE_FILA, JSON.stringify(fila));
  } catch {
    // armazenamento cheio
  }
}

export function enfileirar(op: OpSync) {
  if (typeof window === 'undefined') return;
  salvarFila([...lerFila(), op]);
  void enviarPendencias();
}

// ── Envio das pendências ─────────────────────────────────────────────────────
let enviando = false;

export async function enviarPendencias(): Promise<boolean> {
  if (enviando || !(await logada())) return false;

  const fila = lerFila();
  if (fila.length === 0) return true;

  enviando = true;
  try {
    const { error } = await getSupabase().rpc('sync_aplicar', { ops: fila });
    if (error) return false;
    salvarFila(lerFila().slice(fila.length));
    return true;
  } catch {
    return false;
  } finally {
    enviando = false;
  }
}

// ── Puxar tudo da nuvem ──────────────────────────────────────────────────────
export async function puxarDaNuvem(): Promise<boolean> {
  if (!(await logada())) return false;

  const enviou = await enviarPendencias();
  if (!enviou && lerFila().length > 0) return false;

  try {
    const { data, error } = await getSupabase().rpc('sync_pull');
    if (error || !data) return false;

    const nuvem = data as DadosNuvem;
    storage.substituirTudo({
      criancas: nuvem.criancas ?? [],
      sessoes: nuvem.sessoes ?? [],
      evolucoes: nuvem.evolucoes ?? [],
      reunioes: nuvem.reunioes ?? [],
      observacoes: nuvem.observacoes ?? [],
    });

    if (nuvem.preferencias) {
      try {
        const prefs = nuvem.preferencias as { tema?: string; cores?: unknown; pastas?: unknown };
        if (prefs.tema === 'claro' || prefs.tema === 'escuro') {
          window.localStorage.setItem(CHAVE_TEMA, prefs.tema);
        }
        if (prefs.cores) {
          window.localStorage.setItem(CHAVE_CORES, JSON.stringify(prefs.cores));
        }
        if (Array.isArray(prefs.pastas)) {
          window.localStorage.setItem(CHAVE_PASTAS, JSON.stringify(prefs.pastas));
        }
        window.dispatchEvent(new Event(EVENTO_PREFS));
      } catch {
        // preferências malformadas
      }
    }
    return true;
  } catch {
    return false;
  }
}

// ── Sincronização inteligente no início ──────────────────────────────────────
// Se a nuvem estiver vazia mas tivermos dados locais (ex: mock data ou dados
// criados offline), sobe tudo para a nuvem em vez de sobrescrever o local.
async function sincronizarInicial() {
  if (!(await logada())) return;

  try {
    // Primeiro envia eventuais pendências acumuladas offline
    await enviarPendencias();

    // Puxa snapshot da nuvem para decidir o que fazer
    const { data, error } = await getSupabase().rpc('sync_pull');
    if (error || !data) return;

    const nuvem = data as DadosNuvem;
    const nuvemVazia =
      (nuvem.criancas?.length ?? 0) === 0 &&
      (nuvem.sessoes?.length ?? 0) === 0;

    if (nuvemVazia && storage.getCriancas().length > 0) {
      // Nuvem vazia + dados locais existem → sobe os dados locais
      const ops: OpSync[] = [
        ...storage.getCriancas().map((c): OpSync => ({ tipo: 'upsert', tabela: 'criancas', id: c.id, dados: c })),
        ...storage.getSessoes().map((s): OpSync => ({ tipo: 'upsert', tabela: 'sessoes', id: s.id, dados: s })),
        ...storage.getEvolucoes().map((e): OpSync => ({ tipo: 'upsert', tabela: 'evolucoes', id: e.id, dados: e })),
        ...storage.getReunioesAll().map((r): OpSync => ({ tipo: 'upsert', tabela: 'reunioes', id: r.id, dados: r })),
        ...storage.getObservacoes().map((o): OpSync => ({ tipo: 'upsert', tabela: 'observacoes', id: o.id, dados: o })),
      ];
      if (ops.length > 0) {
        await getSupabase().rpc('sync_aplicar', { ops });
      }
    } else if (!nuvemVazia) {
      // Nuvem tem dados → substitui local (a nuvem é a fonte de verdade)
      storage.substituirTudo({
        criancas: nuvem.criancas ?? [],
        sessoes: nuvem.sessoes ?? [],
        evolucoes: nuvem.evolucoes ?? [],
        reunioes: nuvem.reunioes ?? [],
        observacoes: nuvem.observacoes ?? [],
      });

      if (nuvem.preferencias) {
        try {
          const prefs = nuvem.preferencias as { tema?: string; cores?: unknown; pastas?: unknown };
          if (prefs.tema === 'claro' || prefs.tema === 'escuro') {
            window.localStorage.setItem(CHAVE_TEMA, prefs.tema);
          }
          if (prefs.cores) {
            window.localStorage.setItem(CHAVE_CORES, JSON.stringify(prefs.cores));
          }
          if (Array.isArray(prefs.pastas)) {
            window.localStorage.setItem(CHAVE_PASTAS, JSON.stringify(prefs.pastas));
          }
          window.dispatchEvent(new Event(EVENTO_PREFS));
        } catch {
          // preferências malformadas
        }
      }
    }

    // A nuvem ainda não tem nenhuma preferência salva (nenhum aparelho jamais
    // enviou tema/cores/pastas — ex.: o tema deste aparelho veio só do
    // prefers-color-scheme do sistema, sem passar pelo toggle manual).
    // Sem isto, esse aparelho nunca "apresenta" seu tema à nuvem e cada
    // aparelho fica preso ao próprio padrão local para sempre, mesmo com
    // dados (crianças/sessões) já sincronizados entre eles.
    if (!nuvem.preferencias) {
      sincronizarPrefs();
    }
  } catch {
    // Sem conexão — app continua com dados locais
  }
}

// ── Preferências (tema/cores/pastas) → nuvem ─────────────────────────────────
// Monta o pacote completo de preferências a partir do localStorage e envia.
// Tema, cores e pastas (níveis) compartilham a mesma "linha" de preferências.
export function sincronizarPrefs() {
  if (typeof window === 'undefined') return;
  const tema = window.localStorage.getItem(CHAVE_TEMA) ?? 'claro';
  let cores: unknown = null;
  let pastas: unknown = null;
  try { cores = JSON.parse(window.localStorage.getItem(CHAVE_CORES) ?? 'null'); } catch { /* ignora */ }
  try { pastas = JSON.parse(window.localStorage.getItem(CHAVE_PASTAS) ?? 'null'); } catch { /* ignora */ }
  enfileirar({ tipo: 'upsert', tabela: 'preferencias', id: 'rafaela', dados: { tema, cores, pastas } });
}

// ── Inicialização (chamada pelo ClientInit sempre que a usuária está logada) ─
let ligado = false;

export function iniciarSync() {
  if (typeof window === 'undefined') return;

  if (!ligado) {
    ligado = true;
    // Replica toda mutação local para a nuvem
    storage.registrarAoMutar((op) => enfileirar(op));
    // Quando a internet volta, envia o que ficou na fila
    window.addEventListener('online', () => {
      void enviarPendencias();
    });
  }

  // Sincronização inicial em background (não bloqueia o carregamento da UI)
  void sincronizarInicial();
}

/** Apaga a fila de pendências (usado ao sair da conta) */
export function limparFila() {
  try {
    window.localStorage.removeItem(CHAVE_FILA);
  } catch {
    // indisponível
  }
}
