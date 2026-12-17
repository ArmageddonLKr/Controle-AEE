
"use client";

import { useMemo } from "react";
import { Users, NotebookPen, Star, Layers } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import Link from "next/link";
import { StatCard } from "@/components/shared/StatCard";
import { NumeroAnimado } from "@/components/shared/NumeroAnimado";
import { Confete } from "@/components/shared/Confete";
import { BirthdayAlert } from "@/components/shared/BirthdayAlert";
import { getGreeting } from "@/lib/utils/greeting";
import { getAniversariosProximos, isAniversarioHoje } from "@/lib/utils/birthday";
import { parseDataLocal } from "@/lib/utils/date";
import { useCriancas, useTodasSessoes, useTodasObservacoes, useTodasEvolucoes } from "@/hooks/useAlunos";
import { rotuloPeriodo } from "@/lib/utils/periodo";

export default function Dashboard() {
  const { criancas, ativas, loading } = useCriancas();
  const { sessoes } = useTodasSessoes();

  const { observacoes } = useTodasObservacoes();
  const { evolucoes } = useTodasEvolucoes();

  // Linha do tempo única: observações (registro atual), evoluções e sessões antigas
  const atividade = useMemo(() => {
    const itens = [
      ...observacoes.map((o) => ({ id: o.id, criancaId: o.criancaId, data: o.fim, tipo: "Observação", detalhe: rotuloPeriodo(o.inicio, o.fim) })),
      ...evolucoes.map((e) => ({ id: e.id, criancaId: e.criancaId, data: e.data, tipo: "Evolução", detalhe: e.periodo })),
      ...sessoes.map((x) => ({ id: x.id, criancaId: x.criancaId, data: x.data, tipo: "Sessão", detalhe: format(parseDataLocal(x.data), "dd/MM/yyyy") })),
    ];
    return itens.sort((a, b) => parseDataLocal(b.data).getTime() - parseDataLocal(a.data).getTime()).slice(0, 6);
  }, [observacoes, evolucoes, sessoes]);

  const observacoesMes = useMemo(() => {
    const hoje = new Date();
    const primeiroDia = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    return observacoes.filter((o) => parseDataLocal(o.fim) >= primeiroDia);
  }, [observacoes]);

  const aniversariosProximos = useMemo(() => getAniversariosProximos(criancas, 7), [criancas]);
  const aniversariosHoje     = useMemo(() => criancas.filter(c => isAniversarioHoje(c.dataNascimento)), [criancas]);

  // "Sem registro recente": última sessão, evolução OU observação (fim do período)
  const criancasSemSessao = useMemo(() => {
    const limite = new Date();
    limite.setDate(limite.getDate() - 15);
    return ativas.filter((c) => {
      const datas = [
        ...sessoes.filter((x) => x.criancaId === c.id).map((x) => x.data),
        ...evolucoes.filter((x) => x.criancaId === c.id).map((x) => x.data),
        ...observacoes.filter((x) => x.criancaId === c.id).map((x) => x.fim),
      ];
      if (datas.length === 0) return true;
      const ultima = datas.map((d) => parseDataLocal(d).getTime()).reduce((a, b) => Math.max(a, b));
      return ultima < limite.getTime();
    });
  }, [ativas, sessoes, evolucoes, observacoes]);

  const dataNumerica = format(new Date(), "dd/MM/yyyy", { locale: ptBR });
  const diaSemana    = format(new Date(), "EEEE", { locale: ptBR });
  // Só a primeira letra maiúscula (ex.: "Quinta-feira"), mantendo "feira" minúsculo
  const dataHoje  = `${diaSemana.charAt(0).toUpperCase()}${diaSemana.slice(1)}, ${dataNumerica}`;
  const saudacao  = getGreeting("Rafaela Dias");
  const temDados  = !loading && (criancas.length > 0 || sessoes.length > 0);

  return (
    <div className="flex flex-col gap-5 md:gap-6">

      {/* ── Cabeçalho ── */}
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold leading-tight" style={{ color: "var(--accent-primary)" }}>
          {saudacao}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
          {dataHoje}
        </p>
      </div>

      {/* ── Alerta de aniversário hoje ── */}
      {aniversariosHoje.length > 0 && (
        <div
          className="rounded-xl p-4 flex items-center gap-3 relative overflow-hidden"
          style={{
            background: "var(--accent-light)",
            border: "1px solid rgba(74,158,191,0.2)",
          }}
        >
          <Confete />
          <span className="text-3xl relative z-[2]">🎉</span>
          <div className="relative z-[2]">
            <p className="font-bold text-sm md:text-base" style={{ color: "var(--accent-primary)" }}>
              {aniversariosHoje.length === 1
                ? `Hoje é aniversário de ${aniversariosHoje[0].nome.split(" ")[0]}!`
                : `${aniversariosHoje.length} aniversários hoje!`}
            </p>
            <p className="text-xs md:text-sm mt-0.5" style={{ color: "var(--accent-primary)", opacity: 0.8 }}>
              {aniversariosHoje.map(c => c.nome.split(" ")[0]).join(", ")} 🎂
            </p>
          </div>
        </div>
      )}

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <StatCard href="/alunos?status=ativo"    className="fade-slide-up" style={{ animationDelay: "0ms" }}   titulo="Crianças ativas"      valor={<NumeroAnimado value={ativas.length} />}               icone={<Users    size={20} />} cor="azul"  />
        <StatCard href="/alunos" className="fade-slide-up" style={{ animationDelay: "60ms" }}  titulo="Observações este mês" valor={<NumeroAnimado value={observacoesMes.length} />}        icone={<NotebookPen size={20} />} cor="verde" />
        <StatCard href="/calendario"             className="fade-slide-up" style={{ animationDelay: "120ms" }} titulo="Aniversários (7 dias)" valor={<NumeroAnimado value={aniversariosProximos.length} />} icone={<Star     size={20} />} cor="ambar" />
        <StatCard href="/relatorios" className="fade-slide-up" style={{ animationDelay: "180ms" }} titulo="Registros no total"   valor={<NumeroAnimado value={observacoes.length + evolucoes.length + sessoes.length} />} icone={<Layers size={20} />} cor="roxo"  />
      </div>
      <p className="text-xs -mt-1" style={{ color: "var(--text-muted)" }}>
        Toque em um card para ver os detalhes · segure para mudar a cor de todos.
      </p>

      {/* ── Estado vazio — sem dados ainda ── */}
      {!loading && !temDados && (
        <div
          className="rounded-xl p-8 flex flex-col items-center text-center gap-3"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
        >
          <span className="text-5xl">👋</span>
          <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Bem-vinda ao Controle AEE, Rafaela!
          </h2>
          <p className="text-sm max-w-sm" style={{ color: "var(--text-muted)" }}>
            O sistema está pronto para uso. Comece cadastrando a primeira criança —
            os dados ficam salvos com segurança neste dispositivo.
          </p>
          <Link
            href="/alunos/novo"
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all"
            style={{ background: "var(--accent-primary)" }}
          >
            <Users size={16} />
            Cadastrar primeira criança
          </Link>
        </div>
      )}

      {/* ── Grade de conteúdo (visível quando há dados) ── */}
      {temDados && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 md:gap-6">

          <div className="flex flex-col gap-5">
            <BirthdayAlert criancas={criancas} />

            {criancasSemSessao.length > 0 && (
              <div
                className="rounded-xl p-4"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-lg">⚠️</span>
                  <h3 className="font-semibold text-sm" style={{ color: "var(--warning)" }}>
                    Atenção ({criancasSemSessao.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {criancasSemSessao.slice(0, 3).map((c) => (
                    <Link
                      key={c.id}
                      href={`/alunos/perfil/?id=${c.id}`}
                      className="block p-2.5 rounded-lg transition-colors"
                      style={{ background: "var(--bg-primary)" }}
                    >
                      <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                        {c.nome}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                        Sem nenhum registro (sessão, evolução ou observação) há mais de 15 dias.
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Atividade recente */}
          <div
            className="rounded-xl p-5"
            style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
          >
            <h3 className="font-semibold text-sm mb-4" style={{ color: "var(--text-secondary)" }}>
              Atividade recente
            </h3>
            {atividade.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                  Nenhum registro ainda. Abra o perfil de uma criança e escreva a observação da semana.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {atividade.map((item) => {
                  const crianca = criancas.find((c) => c.id === item.criancaId);
                  if (!crianca) return null;
                  return (
                    <li key={item.id} className="pb-3 last:pb-0 border-b last:border-b-0" style={{ borderColor: "var(--border)" }}>
                      <Link href={`/alunos/perfil/?id=${crianca.id}`} className="flex items-center gap-3">
                        <div
                          className="h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                          style={{ background: "var(--accent-light)", color: "var(--accent-primary)" }}
                          aria-hidden
                        >
                          {crianca.nome.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{crianca.nome}</p>
                          <p className="text-xs" style={{ color: "var(--text-muted)" }}>{item.detalhe}</p>
                        </div>
                        <span
                          className="text-xs font-semibold px-2.5 py-1 rounded-full"
                          style={{ background: "var(--accent-light)", color: "var(--accent-primary)" }}
                        >
                          {item.tipo}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
