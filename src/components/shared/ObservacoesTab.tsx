// src/components/shared/ObservacoesTab.tsx
// Aba de observações livres da criança — edição rápida sem precisar abrir
// o formulário completo de cadastro. Sincroniza normalmente com a nuvem
// (mesmo mecanismo de updateCrianca usado no resto do app).
'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { updateCrianca } from '@/lib/storage';
import type { Crianca } from '@/types';

export default function ObservacoesTab({ crianca }: { crianca: Crianca }) {
  const { toast } = useToast();
  const [texto, setTexto] = useState(crianca.observacoesImportantes ?? '');

  const alterado = texto !== (crianca.observacoesImportantes ?? '');

  function salvar() {
    updateCrianca(crianca.id, { observacoesImportantes: texto.trim() || undefined });
    toast({ title: 'Observações salvas', description: 'Sincronizado em todos os aparelhos.' });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Observações</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Anotações livres sobre {crianca.nome.split(' ')[0]} — aparecem também em destaque na
          lateral do perfil e são sincronizadas em todos os seus aparelhos.
        </p>
        <Textarea
          rows={10}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escreva aqui observações importantes sobre esta criança..."
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {alterado ? 'Alterações não salvas.' : 'Tudo salvo.'}
          </p>
          <Button
            size="sm"
            disabled={!alterado}
            onClick={salvar}
            style={{ background: 'var(--accent-primary)' }}
            className="text-white hover:opacity-90 disabled:opacity-50"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" /> Salvar observações
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
