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

const TAMANHO_LOTE = 400;

/** Envia uma lista de operações em lotes (o servidor limita o tamanho de cada pedido) */
async function enviarOps(ops: OpSync[]): Promise<boolean> {
  for (let k = 0; k < ops.length; k += TAMANHO_LOTE) {
    const { error } = await getSupabase().rpc('sync_aplicar', { ops: ops.slice(k, k + TAMANHO_LOTE) });
    if (error) return false;
  }
  return true;
}

export function temPendencias(): boolean {
  return lerFila().length > 0;
}

export async function enviarPendencias(): Promise<boolean> {
  if (enviando || !(await logada())) return false;

  const fila = lerFila();
  if (fila.length === 0) return true;

  enviando = true;
  try {
    if (!(await enviarOps(fila))) return false;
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
// REGRA DE OURO: nunca perder dado que só existe neste aparelho.
//  • Primeira sincronização deste aparelho (ou nuvem vazia): tudo que existe
//    localmente SOBE para a nuvem primeiro (o dado local vence em caso de mesmo id).
//  • Depois disso, a nuvem (já com tudo junto) vira a fonte de verdade.
const CHAVE_PRIMEIRA_SYNC = 'controle-aee:primeira-sync-feita';

function opsDeTudoLocal(): OpSync[] {
  return [
    ...storage.getCriancas().map((c): OpSync => ({ tipo: 'upsert', tabela: 'criancas', id: c.id, dados: c })),
    ...storage.getSessoes().map((x): OpSync => ({ tipo: 'upsert', tabela: 'sessoes', id: x.id, dados: x })),
    ...storage.getEvolucoes().map((e): OpSync => ({ tipo: 'upsert', tabela: 'evolucoes', id: e.id, dados: e })),
    ...storage.getReunioesAll().map((r): OpSync => ({ tipo: 'upsert', tabela: 'reunioes', id: r.id, dados: r })),
    ...storage.getObservacoes().map((o): OpSync => ({ tipo: 'upsert', tabela: 'observacoes', id: o.id, dados: o })),
  ];
}

function aplicarPrefsDaNuvem(nuvem: DadosNuvem) {
  if (!nuvem.preferencias) return;
  try {
    const prefs = nuvem.preferencias as { tema?: string; cores?: unknown; pastas?: unknown };
    if (prefs.tema === 'claro' || prefs.tema === 'escuro') window.localStorage.setItem(CHAVE_TEMA, prefs.tema);
    if (prefs.cores) window.localStorage.setItem(CHAVE_CORES, JSON.stringify(prefs.cores));
    if (Array.isArray(prefs.pastas)) window.localStorage.setItem(CHAVE_PASTAS, JSON.stringify(prefs.pastas));
    window.dispatchEvent(new Event(EVENTO_PREFS));
  } catch {
    // preferências malformadas
  }
}

async function puxar(): Promise<DadosNuvem | null> {
  const { data, error } = await getSupabase().rpc('sync_pull');
  return error || !data ? null : (data as DadosNuvem);
}

// Cópia de segurança dentro do próprio aparelho: guardada ANTES da primeira
// sincronização, para que nada do que existe aqui se perca em caso de erro.
const CHAVE_COPIA = 'controle-aee:copia-seguranca';
function guardarCopiaSeguranca() {
  try {
    if (window.localStorage.getItem(CHAVE_COPIA) !== null) return;
    const chaves = ['criancas', 'sessoes', 'evolucoes', 'reunioes', 'observacoes'];
    const copia: Record<string, unknown> = { geradaEm: new Date().toISOString() };
    for (const c of chaves) copia[c] = JSON.parse(window.localStorage.getItem(`controle-aee:${c}`) ?? '[]');
    window.localStorage.setItem(CHAVE_COPIA, JSON.stringify(copia));
  } catch {
    // espaço cheio ou dados ilegíveis: segue sem copia (o backup em arquivo continua disponível)
  }
}

async function sincronizarInicial() {
  if (!(await logada())) return;

  try {
    // Primeiro envia eventuais pendências acumuladas offline
    if (!(await enviarPendencias()) && temPendencias()) return;

    let nuvem = await puxar();
    if (!nuvem) return;

    const nuvemVazia =
      (nuvem.criancas?.length ?? 0) === 0 &&
      (nuvem.sessoes?.length ?? 0) === 0 &&
      (nuvem.evolucoes?.length ?? 0) === 0 &&
      (nuvem.reunioes?.length ?? 0) === 0 &&
      (nuvem.observacoes?.length ?? 0) === 0;
    const primeira = window.localStorage.getItem(CHAVE_PRIMEIRA_SYNC) === null;
    const ops = opsDeTudoLocal();
    if (primeira && ops.length > 0) guardarCopiaSeguranca();

    if (ops.length > 0 && (nuvemVazia || primeira)) {
      // Sobe tudo o que existe aqui ANTES de qualquer substituição
      if (!(await enviarOps(ops))) return; // falhou: não mexe em nada, tenta de novo depois
      nuvem = await puxar();
      if (!nuvem) return;
    }

    const nuvemTemDados =
      (nuvem.criancas?.length ?? 0) + (nuvem.sessoes?.length ?? 0) + (nuvem.evolucoes?.length ?? 0) +
      (nuvem.reunioes?.length ?? 0) + (nuvem.observacoes?.length ?? 0) > 0;

    if (nuvemTemDados) {
      storage.substituirTudo({
        criancas: nuvem.criancas ?? [],
        sessoes: nuvem.sessoes ?? [],
        evolucoes: nuvem.evolucoes ?? [],
        reunioes: nuvem.reunioes ?? [],
        observacoes: nuvem.observacoes ?? [],
      });
      aplicarPrefsDaNuvem(nuvem);
    }

    window.localStorage.setItem(CHAVE_PRIMEIRA_SYNC, new Date().toISOString());

    // A nuvem ainda não tem nenhuma preferência salva: este aparelho "apresenta" o seu
    if (!nuvem.preferencias) sincronizarPrefs();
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
    window.localStorage.removeItem(CHAVE_PRIMEIRA_SYNC);
  } catch {
    // indisponível
  }
}
