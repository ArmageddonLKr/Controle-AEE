// src/lib/storage.ts
// Camada de persistência local — os dados ficam salvos no navegador (localStorage).
// Funciona 100% offline e em site estático (GitHub Pages), sem precisar de servidor.
// Quando o Supabase for conectado, esta camada pode ser substituída mantendo a mesma API.
import type { Crianca, Sessao, Evolucao, Reuniao, Observacao } from '@/types';

const KEYS = {
  criancas:  'controle-aee:criancas',
  sessoes:   'controle-aee:sessoes',
  evolucoes: 'controle-aee:evolucoes',
  reunioes:  'controle-aee:reunioes',
  observacoes: 'controle-aee:observacoes',
} as const;

interface Cache {
  criancas: Crianca[];
  sessoes: Sessao[];
  evolucoes: Evolucao[];
  reunioes: Reuniao[];
  observacoes: Observacao[];
}

// Cache em memória — garante referências estáveis para o useSyncExternalStore
let cache: Cache | null = null;
const listeners = new Set<() => void>();

function lerTabela<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    const dados = raw ? JSON.parse(raw) : [];
    return Array.isArray(dados) ? dados : [];
  } catch {
    return [];
  }
}

function carregar(): Cache {
  cache = {
    criancas:  lerTabela<Crianca>(KEYS.criancas),
    sessoes:   lerTabela<Sessao>(KEYS.sessoes),
    evolucoes: lerTabela<Evolucao>(KEYS.evolucoes),
    reunioes:  lerTabela<Reuniao>(KEYS.reunioes),
    observacoes: lerTabela<Observacao>(KEYS.observacoes),
  };
  return cache;
}

function notificar() {
  listeners.forEach((l) => l());
}

function gravar<K extends keyof Cache>(tabela: K, dados: Cache[K]) {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KEYS[tabela], JSON.stringify(dados));
    } catch {
      // Armazenamento cheio ou indisponível — mantém apenas em memória
    }
  }
  cache = { ...(cache ?? carregar()), [tabela]: dados };
  notificar();
}

// ── Assinatura para hooks reativos ──────────────────────────────────────────
export function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

// ── Integração com a sincronização na nuvem ─────────────────────────────────
// A camada de sync (src/lib/sync.ts) se registra aqui para ser avisada de
// cada mutação local e replicá-la na nuvem quando houver conexão.
export interface OpMutacao {
  tipo: 'upsert' | 'delete';
  tabela: 'criancas' | 'sessoes' | 'evolucoes' | 'reunioes' | 'observacoes';
  id: string;
  dados?: unknown;
}

let aoMutar: ((op: OpMutacao) => void) | null = null;

export function registrarAoMutar(callback: (op: OpMutacao) => void) {
  aoMutar = callback;
}

/** Substitui todos os dados locais (usado ao puxar da nuvem — não dispara sync) */
export function substituirTudo(dados: { criancas: Crianca[]; sessoes: Sessao[]; evolucoes: Evolucao[]; reunioes?: Reuniao[]; observacoes?: Observacao[] }) {
  gravar('criancas', dados.criancas);
  gravar('sessoes', dados.sessoes);
  gravar('evolucoes', dados.evolucoes);
  if (dados.reunioes !== undefined) gravar('reunioes', dados.reunioes);
  if (dados.observacoes !== undefined) gravar('observacoes', dados.observacoes);
}

export function getCriancas(): Crianca[] {
  return (cache ?? carregar()).criancas;
}

export function getSessoes(): Sessao[] {
  return (cache ?? carregar()).sessoes;
}

export function getEvolucoes(): Evolucao[] {
  return (cache ?? carregar()).evolucoes;
}

export function getObservacoes(): Observacao[] {
  return (cache ?? carregar()).observacoes;
}

export function getReunioesAll(): Reuniao[] {
  return (cache ?? carregar()).reunioes;
}

// ── Geração de IDs ──────────────────────────────────────────────────────────
export function novoId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// ── CRUD: Crianças ──────────────────────────────────────────────────────────
export function addCrianca(dados: Omit<Crianca, 'id'>): Crianca {
  const nova: Crianca = { ...dados, id: novoId() };
  gravar('criancas', [...getCriancas(), nova]);
  aoMutar?.({ tipo: 'upsert', tabela: 'criancas', id: nova.id, dados: nova });
  return nova;
}

export function updateCrianca(id: string, patch: Partial<Omit<Crianca, 'id'>>): void {
  gravar(
    'criancas',
    getCriancas().map((c) => (c.id === id ? { ...c, ...patch } : c))
  );
  const atualizada = getCriancas().find((c) => c.id === id);
  if (atualizada) aoMutar?.({ tipo: 'upsert', tabela: 'criancas', id, dados: atualizada });
}

export function removeCrianca(id: string): void {
  // Remove também as sessões e evoluções vinculadas à criança
  const sessoesRemovidas = getSessoes().filter((s) => s.criancaId === id);
  const evolucoesRemovidas = getEvolucoes().filter((e) => e.criancaId === id);
  const observacoesRemovidas = getObservacoes().filter((o) => o.criancaId === id);
  gravar('observacoes', getObservacoes().filter((o) => o.criancaId !== id));
  observacoesRemovidas.forEach((o) => aoMutar?.({ tipo: 'delete', tabela: 'observacoes', id: o.id }));
  gravar('sessoes', getSessoes().filter((s) => s.criancaId !== id));
  gravar('evolucoes', getEvolucoes().filter((e) => e.criancaId !== id));
  gravar('criancas', getCriancas().filter((c) => c.id !== id));
  sessoesRemovidas.forEach((s) => aoMutar?.({ tipo: 'delete', tabela: 'sessoes', id: s.id }));
  evolucoesRemovidas.forEach((e) => aoMutar?.({ tipo: 'delete', tabela: 'evolucoes', id: e.id }));
  aoMutar?.({ tipo: 'delete', tabela: 'criancas', id });
}

// ── CRUD: Sessões ───────────────────────────────────────────────────────────
export function addSessao(dados: Omit<Sessao, 'id'>): Sessao {
  const nova: Sessao = { ...dados, id: novoId() };
  gravar('sessoes', [...getSessoes(), nova]);
  aoMutar?.({ tipo: 'upsert', tabela: 'sessoes', id: nova.id, dados: nova });
  return nova;
}

export function updateSessao(id: string, patch: Partial<Omit<Sessao, 'id' | 'criancaId'>>): void {
  gravar('sessoes', getSessoes().map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const atualizada = getSessoes().find((s) => s.id === id);
  if (atualizada) aoMutar?.({ tipo: 'upsert', tabela: 'sessoes', id, dados: atualizada });
}

export function removeSessao(id: string): void {
  gravar('sessoes', getSessoes().filter((s) => s.id !== id));
  aoMutar?.({ tipo: 'delete', tabela: 'sessoes', id });
}

// ── CRUD: Evoluções ─────────────────────────────────────────────────────────
export function addEvolucao(dados: Omit<Evolucao, 'id'>): Evolucao {
  const nova: Evolucao = { ...dados, id: novoId() };
  gravar('evolucoes', [...getEvolucoes(), nova]);
  aoMutar?.({ tipo: 'upsert', tabela: 'evolucoes', id: nova.id, dados: nova });
  return nova;
}

export function updateEvolucao(id: string, patch: Partial<Omit<Evolucao, 'id' | 'criancaId'>>): void {
  gravar('evolucoes', getEvolucoes().map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const atualizada = getEvolucoes().find((e) => e.id === id);
  if (atualizada) aoMutar?.({ tipo: 'upsert', tabela: 'evolucoes', id, dados: atualizada });
}

export function removeEvolucao(id: string): void {
  gravar('evolucoes', getEvolucoes().filter((e) => e.id !== id));
  aoMutar?.({ tipo: 'delete', tabela: 'evolucoes', id });
}

// ── CRUD: Observações por período ───────────────────────────────────────────
/** Salva (cria ou atualiza) a observação de um período exato da criança */
export function salvarObservacao(criancaId: string, inicio: string, fim: string, texto: string): Observacao | null {
  const existente = getObservacoes().find((o) => o.criancaId === criancaId && o.inicio === inicio && o.fim === fim);
  const limpo = texto.trim();
  if (!limpo) {
    if (existente) removeObservacao(existente.id);
    return null;
  }
  const obs: Observacao = {
    id: existente?.id ?? novoId(),
    criancaId, inicio, fim, texto: limpo,
    atualizadoEm: new Date().toISOString(),
  };
  gravar('observacoes', existente
    ? getObservacoes().map((o) => (o.id === obs.id ? obs : o))
    : [...getObservacoes(), obs]);
  aoMutar?.({ tipo: 'upsert', tabela: 'observacoes', id: obs.id, dados: obs });
  return obs;
}

export function removeObservacao(id: string): void {
  gravar('observacoes', getObservacoes().filter((o) => o.id !== id));
  aoMutar?.({ tipo: 'delete', tabela: 'observacoes', id });
}

// ── CRUD: Reuniões ──────────────────────────────────────────────────────────
export function addReuniao(dados: Omit<Reuniao, 'id'>): Reuniao {
  const nova: Reuniao = { ...dados, id: novoId() };
  gravar('reunioes', [...getReunioesAll(), nova]);
  aoMutar?.({ tipo: 'upsert', tabela: 'reunioes', id: nova.id, dados: nova });
  return nova;
}

export function updateReuniao(id: string, patch: Partial<Omit<Reuniao, 'id'>>): void {
  gravar('reunioes', getReunioesAll().map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const atualizada = getReunioesAll().find((r) => r.id === id);
  if (atualizada) aoMutar?.({ tipo: 'upsert', tabela: 'reunioes', id, dados: atualizada });
}

export function removeReuniao(id: string): void {
  gravar('reunioes', getReunioesAll().filter((r) => r.id !== id));
  aoMutar?.({ tipo: 'delete', tabela: 'reunioes', id });
}

// ── Seed de dados de demonstração ───────────────────────────────────────────
// Só insere se não houver nenhuma criança ainda (primeira abertura em novo dispositivo).
export function seedMockData(dados: { criancas: Crianca[]; sessoes: Sessao[]; evolucoes: Evolucao[]; reunioes: Reuniao[] }): void {
  if (typeof window === 'undefined') return;
  if (getCriancas().length > 0) return; // já tem dados — não sobrescreve
  gravar('criancas', dados.criancas);
  gravar('sessoes', dados.sessoes);
  gravar('evolucoes', dados.evolucoes);
  gravar('reunioes', dados.reunioes);
}

// ── Dados de exemplo (ids "mock-*") ──────────────────────────────────────────
export function temExemplos(): boolean {
  return getCriancas().some((c) => c.id.startsWith('mock-')) || getReunioesAll().some((r) => r.id.startsWith('mock-'));
}

/** Remove só os dados de demonstração; nunca mexe em cadastros reais */
export function removerExemplos(): number {
  let total = 0;
  getCriancas().filter((c) => c.id.startsWith('mock-')).forEach((c) => { removeCrianca(c.id); total++; });
  getReunioesAll().filter((r) => r.id.startsWith('mock-')).forEach((r) => { removeReuniao(r.id); total++; });
  return total;
}

// ── Importar backup (arquivo JSON gerado em Configurações) ───────────────────
const LIMITE_IMPORT = 20000;

function itensValidos<T extends { id: string }>(v: unknown): T[] {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (x): x is T => !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' && (x as { id: string }).id.length > 0 && (x as { id: string }).id.length <= 100
  );
}

/** Mescla o backup aos dados atuais (mesmo id: o backup vence). Nada é apagado. */
export function importarBackup(pacote: unknown): { ok: boolean; total: number; erro?: string } {
  if (!pacote || typeof pacote !== 'object' || (pacote as { app?: unknown }).app !== 'Controle AEE') {
    return { ok: false, total: 0, erro: 'Este arquivo não é um backup do Controle AEE.' };
  }
  const p = pacote as Record<string, unknown>;
  const criancas = itensValidos<Crianca>(p.criancas).filter((c) => typeof c.nome === 'string');
  const sessoes = itensValidos<Sessao>(p.sessoes);
  const evolucoes = itensValidos<Evolucao>(p.evolucoes);
  const reunioes = itensValidos<Reuniao>(p.reunioes);
  const observacoes = itensValidos<Observacao>(p.observacoes);
  const total = criancas.length + sessoes.length + evolucoes.length + reunioes.length + observacoes.length;
  if (total === 0) return { ok: false, total: 0, erro: 'O backup está vazio.' };
  if (total > LIMITE_IMPORT) return { ok: false, total, erro: 'Backup grande demais.' };

  function mesclar<T extends { id: string }>(tabela: keyof Cache & OpMutacao['tabela'], atuais: T[], novos: T[]) {
    const mapa = new Map(atuais.map((x) => [x.id, x]));
    novos.forEach((x) => mapa.set(x.id, x));
    gravar(tabela, [...mapa.values()] as never);
    novos.forEach((x) => aoMutar?.({ tipo: 'upsert', tabela, id: x.id, dados: x }));
  }
  mesclar('criancas', getCriancas(), criancas);
  mesclar('sessoes', getSessoes(), sessoes);
  mesclar('evolucoes', getEvolucoes(), evolucoes);
  mesclar('reunioes', getReunioesAll(), reunioes);
  mesclar('observacoes', getObservacoes(), observacoes);
  return { ok: true, total };
}

// ── Apaga todos os dados deste aparelho (ao sair da conta / direito de exclusão) ──
export function limparDadosLocais(): void {
  if (typeof window === 'undefined') return;
  try {
    (Object.values(KEYS) as string[]).forEach((k) => window.localStorage.removeItem(k));
    window.localStorage.removeItem('controle-aee:copia-seguranca');
  } catch {
    // armazenamento indisponível
  }
  cache = { criancas: [], sessoes: [], evolucoes: [], reunioes: [], observacoes: [] };
  notificar();
}

// ── Sincronização entre abas abertas do navegador ───────────────────────────
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key && (Object.values(KEYS) as string[]).includes(e.key)) {
      carregar();
      notificar();
    }
  });
}
