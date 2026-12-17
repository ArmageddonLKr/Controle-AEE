import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Crianca, Sessao, Evolucao, Reuniao, Observacao } from "@/types";
import { rotuloPeriodo } from "./periodo";
import { parseDataLocal } from "./date";

const TIPO_REUNIAO_LABEL: Record<Reuniao["tipo"], string> = {
  pedagogica: "Pedagógica",
  familiar: "Familiar",
  multiprofissional: "Multiprofissional",
  formacao: "Formação",
  outra: "Outra",
};

const LARGURA_CONTEUDO = 180;

export interface ColunaExport {
  header: string;
  dataKey: string;
}

export function exportarRelatorioAtendimentosPDF(
  titulo: string,
  subtitulo: string,
  colunas: ColunaExport[],
  linhas: Record<string, unknown>[],
  nomeArquivo: string
) {
  const doc = new jsPDF({ orientation: "landscape" });
  const larguraPagina = doc.internal.pageSize.width;

  // Cabeçalho colorido
  doc.setFillColor(30, 58, 95); // azul-petróleo
  doc.rect(0, 0, larguraPagina, 22, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Controle AEE", 14, 10);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Rafaela Dias — Atendimento Educacional Especializado", 14, 17);

  const dataHora = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  doc.text(`Gerado em: ${dataHora}`, larguraPagina - 14, 14, { align: "right" });

  // Título da seção
  doc.setTextColor(26, 43, 69);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, 14, 32);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(74, 96, 128);
  doc.text(subtitulo, 14, 39);

  // Tabela
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  autoTable(doc, {
    startY: 46,
    columns: colunas.map((c) => ({ header: c.header, dataKey: c.dataKey })),
    body: linhas as any,
    headStyles: {
      fillColor: [30, 58, 95],
      textColor: 255,
      fontStyle: "bold",
      fontSize: 9,
    },
    alternateRowStyles: { fillColor: [240, 247, 255] },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 3,
      textColor: [26, 43, 69],
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${nomeArquivo}.pdf`);
}

/** Escreve um parágrafo com quebra automática de linha e devolve o novo y. */
function escreverParagrafo(doc: jsPDF, texto: string, x: number, y: number, largura: number, alturaLinha = 5): number {
  const linhas = doc.splitTextToSize(texto, largura);
  doc.text(linhas, x, y);
  return y + linhas.length * alturaLinha;
}

export function exportarFichaCriancaPDF(
  crianca: Crianca,
  sessoes: Sessao[],
  evolucoes: Evolucao[],
  reunioes: Reuniao[] = [],
  observacoes: Observacao[] = []
) {
  const doc = new jsPDF();
  const larguraPagina = doc.internal.pageSize.width;
  const alturaPagina = doc.internal.pageSize.height;

  // Cabeçalho
  doc.setFillColor(30, 58, 95);
  doc.rect(0, 0, larguraPagina, 25, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Controle AEE — Ficha da Criança", 14, 11);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Rafaela Dias — Atendimento Educacional Especializado", 14, 19);

  const dataHora = format(new Date(), "dd/MM/yyyy", { locale: ptBR });
  doc.text(`Gerado em: ${dataHora}`, larguraPagina - 14, 19, { align: "right" });

  // Dados da criança
  doc.setTextColor(26, 43, 69);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(crianca.nome, 14, 35);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(74, 96, 128);
  doc.text(`${crianca.escola} — ${crianca.turma} | Turno: ${crianca.turno}`, 14, 42);

  // Diagnóstico(s) — cada um em sua própria linha, com quebra automática,
  // para nunca sobrepor o texto seguinte (a lista pode ter tamanho variável).
  let y = 49;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(26, 43, 69);
  doc.text("Diagnóstico(s):", 14, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(74, 96, 128);
  if (crianca.diagnosticos.length === 0) {
    doc.text("Nenhum diagnóstico informado.", 16, y);
    y += 5;
  } else {
    crianca.diagnosticos.forEach((d) => {
      y = escreverParagrafo(doc, `•  ${d}`, 16, y, LARGURA_CONTEUDO - 2);
    });
  }
  y += 3;

  doc.setTextColor(74, 96, 128);
  doc.setFont("helvetica", "normal");
  doc.text(`Status: ${crianca.status} | Início: ${format(parseDataLocal(crianca.dataInicioAcompanhamento), "dd/MM/yyyy", { locale: ptBR })}`, 14, y);
  y += 6;

  if (crianca.serie || crianca.professorRegente) {
    const linha = [
      crianca.serie ? `Série: ${crianca.serie}` : null,
      crianca.professorRegente ? `Professor(a) regente: ${crianca.professorRegente}` : null,
    ].filter(Boolean).join("  |  ");
    y = escreverParagrafo(doc, linha, 14, y, LARGURA_CONTEUDO, 4);
  }
  y += 6;

  // Dados clínicos — CIDs, medicamentos, alergias
  if (crianca.cids.length > 0 || (crianca.medicamentos?.length ?? 0) > 0 || (crianca.alergias?.length ?? 0) > 0) {
    if (y > alturaPagina - 30) { doc.addPage(); y = 20; }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(26, 43, 69);
    doc.text("Dados Clínicos", 14, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(74, 96, 128);
    if (crianca.cids.length > 0) {
      y = escreverParagrafo(doc, `CIDs: ${crianca.cids.join(", ")}`, 14, y, LARGURA_CONTEUDO, 4);
    }
    if (crianca.medicamentos && crianca.medicamentos.length > 0) {
      y = escreverParagrafo(doc, `Medicamentos: ${crianca.medicamentos.join(", ")}`, 14, y, LARGURA_CONTEUDO, 4);
    }
    if (crianca.alergias && crianca.alergias.length > 0) {
      y = escreverParagrafo(doc, `Alergias: ${crianca.alergias.join(", ")}`, 14, y, LARGURA_CONTEUDO, 4);
    }
    y += 5;
  }

  // Responsáveis
  if (crianca.responsaveis.length > 0) {
    if (y > alturaPagina - 30) { doc.addPage(); y = 20; }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(26, 43, 69);
    doc.text("Responsáveis", 14, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(74, 96, 128);
    crianca.responsaveis.forEach((r) => {
      const linha = `•  ${r.nome} (${r.parentesco})${r.telefone ? ` — ${r.telefone}` : ""}`;
      y = escreverParagrafo(doc, linha, 14, y, LARGURA_CONTEUDO, 4);
    });
    y += 5;
  }

  // Observações importantes
  if (crianca.observacoesImportantes?.trim()) {
    if (y > alturaPagina - 35) { doc.addPage(); y = 20; }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(240, 165, 0);
    doc.text("Observações Importantes", 14, y);
    y += 5;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(26, 43, 69);
    y = escreverParagrafo(doc, crianca.observacoesImportantes, 14, y, LARGURA_CONTEUDO);
    y += 7;
  }

  if (y > alturaPagina - 40) {
    doc.addPage();
    y = 20;
  }

  // Tabela de sessões
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(26, 43, 69);
  doc.text("Histórico de Sessões", 14, y);
  y += 8;

  if (sessoes.length === 0) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(143, 163, 188);
    doc.text("Nenhuma sessão registrada.", 14, y);
    y += 12;
  } else {
    const linhasSessoes = sessoes.map((s) => ({
      data: format(parseDataLocal(s.data), "dd/MM/yyyy", { locale: ptBR }),
      tipo: s.tipo,
      duracao: `${s.duracao} min`,
      presenca: s.presente ? "Presente" : `Falta${s.motivoFalta ? ` (${s.motivoFalta})` : ""}`,
      anotacoes: s.anotacoes.trim() ? s.anotacoes : "-",
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    autoTable(doc, {
      startY: y,
      columns: [
        { header: "Data", dataKey: "data" },
        { header: "Tipo", dataKey: "tipo" },
        { header: "Duração", dataKey: "duracao" },
        { header: "Presença", dataKey: "presenca" },
        { header: "Anotações", dataKey: "anotacoes" },
      ],
      body: linhasSessoes as any,
      headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8 },
      alternateRowStyles: { fillColor: [240, 247, 255] },
      styles: { fontSize: 7, cellPadding: 2, textColor: [26, 43, 69] },
      columnStyles: { anotacoes: { cellWidth: 80 } },
      margin: { left: 14, right: 14 },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  }

  // Registros de evolução
  if (y > alturaPagina - 30) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(26, 43, 69);
  doc.text("Registros de Evolução", 14, y);
  y += 7;

  if (evolucoes.length === 0) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(143, 163, 188);
    doc.text("Nenhum registro de evolução.", 14, y);
    y += 12;
  } else {
    evolucoes.forEach((ev) => {
      if (y > alturaPagina - 35) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 58, 95);
      doc.text(`${ev.periodo} — ${format(parseDataLocal(ev.data), "dd/MM/yyyy", { locale: ptBR })}`, 14, y);
      y += 6;

      if (ev.areas.length > 0) {
        doc.setFontSize(8);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(74, 96, 128);
        y = escreverParagrafo(doc, `Áreas: ${ev.areas.join(", ")}`, 14, y, LARGURA_CONTEUDO, 4);
        y += 1;
      }

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(26, 43, 69);
      y = escreverParagrafo(doc, ev.descricao.trim() ? ev.descricao : "-", 14, y, LARGURA_CONTEUDO);
      y += 8;
    });
  }

  // Reuniões
  if (y > alturaPagina - 30) {
    doc.addPage();
    y = 20;
  }

  // Observações por período
  if (observacoes.length > 0) {
    if (y > alturaPagina - 40) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(26, 43, 69);
    doc.text("Observações por período", 14, y);
    y += 7;
    [...observacoes].sort((a, b) => b.inicio.localeCompare(a.inicio)).forEach((o) => {
      if (y > alturaPagina - 35) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 58, 95);
      doc.text(rotuloPeriodo(o.inicio, o.fim).replace(/^./, (c) => c.toUpperCase()), 14, y);
      y += 6;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(26, 43, 69);
      y = escreverParagrafo(doc, o.texto, 14, y, LARGURA_CONTEUDO);
      y += 5;
    });
    y += 4;
    if (y > alturaPagina - 30) {
      doc.addPage();
      y = 20;
    }
  }

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(26, 43, 69);
  doc.text("Reuniões", 14, y);
  y += 7;

  if (reunioes.length === 0) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(143, 163, 188);
    doc.text("Nenhuma reunião registrada.", 14, y);
  } else {
    reunioes.forEach((r) => {
      if (y > alturaPagina - 40) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 58, 95);
      doc.text(`${TIPO_REUNIAO_LABEL[r.tipo]} — ${format(parseDataLocal(r.data), "dd/MM/yyyy", { locale: ptBR })} às ${r.hora}`, 14, y);
      y += 6;

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(26, 43, 69);
      y = escreverParagrafo(doc, r.titulo, 14, y, LARGURA_CONTEUDO);
      y += 1;

      const detalhes = [
        r.local ? `Local: ${r.local}` : null,
        `Duração: ${r.duracao} min`,
        r.participantes.length > 0 ? `Participantes: ${r.participantes.join(", ")}` : null,
      ].filter(Boolean).join("  |  ");

      doc.setFontSize(8);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(74, 96, 128);
      y = escreverParagrafo(doc, detalhes, 14, y, LARGURA_CONTEUDO, 4);
      y += 2;

      if (r.anotacoes.trim()) {
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(26, 43, 69);
        y = escreverParagrafo(doc, r.anotacoes, 14, y, LARGURA_CONTEUDO);
      }
      y += 8;
    });
  }

  const nomeArquivo = crianca.nome.trim().replace(/\s+/g, "_");
  doc.save(`ficha_${nomeArquivo}.pdf`);
}
