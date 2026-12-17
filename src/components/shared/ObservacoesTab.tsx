// src/components/shared/ObservacoesTab.tsx
// Observações POR PERÍODO (semana ou intervalo livre) de cada criança.
// Cada período aparece como "de dia X a dia Y"; ao salvar, um toast confirma
// as datas. Há também a observação fixa (a que aparece em destaque no perfil).
'use client';

import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarRange, ChevronLeft, ChevronRight, Pencil, Save, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { ConfirmarExclusao } from '@/components/shared/ConfirmarExclusao';
import { useToast } from '@/hooks/use-toast';
import { useObservacoesByCriancaId } from '@/hooks/useAlunos';
import { removeObservacao, salvarObservacao, updateCrianca } from '@/lib/storage';
import { hojeISO, parseDataLocal } from '@/lib/utils/date';
import type { Crianca } from '@/types';

function paraISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

/** Segunda a domingo da semana que contém a data */
function semanaDe(iso: string): { inicio: string; fim: string } {
  const d = parseDataLocal(iso);
  const dow = (d.getDay() + 6) % 7; // segunda = 0
  const ini = new Date(d);
  ini.setDate(d.getDate() - dow);
  const fim = new Date(ini);
  fim.setDate(ini.getDate() + 6);
  return { inicio: paraISO(ini), fim: paraISO(fim) };
}

function deslocar(iso: string, dias: number): string {
  const d = parseDataLocal(iso);
  d.setDate(d.getDate() + dias);
  return paraISO(d);
}

/** "de 15/12 a 21/12/2026" (ou "no dia 15/12/2026" se for um dia só) */
export function rotuloPeriodo(inicio: string, fim: string): string {
  const a = parseDataLocal(inicio);
  const b = parseDataLocal(fim);
  if (inicio === fim) return `dia ${format(a, 'dd/MM/yyyy')}`;
  const mesmoAno = a.getFullYear() === b.getFullYear();
  return `de ${format(a, mesmoAno ? 'dd/MM' : 'dd/MM/yyyy')} a ${format(b, 'dd/MM/yyyy')}`;
}

export default function ObservacoesTab({ crianca }: { crianca: Crianca }) {
  const { toast } = useToast();
  const { observacoes } = useObservacoesByCriancaId(crianca.id);

  const [inicio, setInicio] = useState(() => semanaDe(hojeISO()).inicio);
  const [fim, setFim] = useState(() => semanaDe(hojeISO()).fim);
  const [texto, setTexto] = useState('');

  const existente = useMemo(
    () => observacoes.find((o) => o.inicio === inicio && o.fim === fim),
    [observacoes, inicio, fim]
  );

  // Ao trocar de período, carrega o texto já salvo para ele (ou vazio)
  useEffect(() => {
    setTexto(existente?.texto ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicio, fim, existente?.id]);

  const alterado = texto.trim() !== (existente?.texto ?? '');
  const periodoValido = !!inicio && !!fim && inicio <= fim;
  const semanaAtual = semanaDe(hojeISO());
  const ehSemanaAtual = inicio === semanaAtual.inicio && fim === semanaAtual.fim;

  function irSemana(delta: number) {
    const base = semanaDe(deslocar(inicio, delta * 7));
    setInicio(base.inicio);
    setFim(base.fim);
  }

  function salvar() {
    if (!periodoValido) return;
    const r = salvarObservacao(crianca.id, inicio, fim, texto);
    toast({
      title: r ? 'Observação salva' : 'Observação removida',
      description: `Período ${rotuloPeriodo(inicio, fim)} • sincronizado em todos os aparelhos.`,
    });
  }

  function abrir(i: string, f: string) {
    setInicio(i);
    setFim(f);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Observação fixa (destaque lateral do perfil)
  const [fixa, setFixa] = useState(crianca.observacoesImportantes ?? '');
  const fixaAlterada = fixa !== (crianca.observacoesImportantes ?? '');
  function salvarFixa() {
    updateCrianca(crianca.id, { observacoesImportantes: fixa.trim() || undefined });
    toast({ title: 'Observação fixa salva', description: 'Aparece em destaque na lateral do perfil.' });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange size={18} /> Observações por período
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Navegação por semana */}
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" size="icon" onClick={() => irSemana(-1)} aria-label="Semana anterior">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-center">
              <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                {periodoValido ? `Observações ${rotuloPeriodo(inicio, fim)}` : 'Escolha um período válido'}
              </p>
              {ehSemanaAtual && (
                <p className="text-xs" style={{ color: 'var(--accent-primary)' }}>Semana atual</p>
              )}
            </div>
            <Button variant="outline" size="icon" onClick={() => irSemana(1)} aria-label="Próxima semana">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Período personalizado */}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              De
              <Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </label>
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Até
              <Input type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} />
            </label>
          </div>
          {!ehSemanaAtual && (
            <Button variant="ghost" size="sm" onClick={() => { setInicio(semanaAtual.inicio); setFim(semanaAtual.fim); }}>
              Voltar para a semana atual
            </Button>
          )}

          <Textarea
            rows={8}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={`Como foi a semana de ${crianca.nome.split(' ')[0]}? Escreva as observações deste período...`}
            disabled={!periodoValido}
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {!periodoValido ? 'A data final precisa ser igual ou depois da inicial.' : alterado ? 'Alterações não salvas.' : existente ? 'Tudo salvo.' : 'Nenhuma observação neste período.'}
            </p>
            <Button
              size="sm"
              disabled={!alterado || !periodoValido}
              onClick={salvar}
              style={{ background: 'var(--accent-primary)' }}
              className="text-white hover:opacity-90 disabled:opacity-50"
            >
              <Save className="mr-1.5 h-3.5 w-3.5" /> Salvar este período
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Histórico */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico ({observacoes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {observacoes.length === 0 && (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Nenhuma observação por período ainda. Escreva acima e salve — cada semana fica registrada aqui.
            </p>
          )}
          {observacoes.map((o) => (
            <div key={o.id} className="rounded-lg p-3" style={{ border: '1px solid var(--border)', background: 'var(--bg-primary)' }}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <p className="text-sm font-bold" style={{ color: 'var(--accent-primary)' }}>
                  {rotuloPeriodo(o.inicio, o.fim)}
                </p>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Editar período" onClick={() => abrir(o.inicio, o.fim)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <ConfirmarExclusao
                    titulo="Excluir esta observação?"
                    descricao={`A observação ${rotuloPeriodo(o.inicio, o.fim)} será apagada. Essa ação não pode ser desfeita.`}
                    tituloBotao="Excluir observação"
                    onConfirmar={() => {
                      removeObservacao(o.id);
                      toast({ title: 'Observação excluída', description: `Período ${rotuloPeriodo(o.inicio, o.fim)}.` });
                    }}
                  />
                </div>
              </div>
              <p className="text-sm whitespace-pre-wrap" style={{ color: 'var(--text-primary)' }}>{o.texto}</p>
              <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                Atualizado em {format(new Date(o.atualizadoEm), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Observação fixa */}
      <Card>
        <CardHeader>
          <CardTitle>Observação fixa</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Aviso permanente sobre {crianca.nome.split(' ')[0]} (cuidados, gatilhos…). Aparece em destaque na lateral do perfil.
          </p>
          <Textarea rows={4} value={fixa} onChange={(e) => setFixa(e.target.value)} placeholder="Ex.: sensível a barulho alto; precisa de rotina visual." />
          <div className="flex justify-end">
            <Button size="sm" disabled={!fixaAlterada} onClick={salvarFixa} variant="outline">
              <Save className="mr-1.5 h-3.5 w-3.5" /> Salvar observação fixa
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
