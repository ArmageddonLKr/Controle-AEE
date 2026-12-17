import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ShadingType,
} from "docx";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Crianca, Sessao, Evolucao, Reuniao, Observacao } from "@/types";
import { parseDataLocal } from "./date";
import { rotuloPeriodo } from "./periodo";

const AZUL_PETROLEO = "1E3A5F";
const AZUL_CLARO = "E0F4F8";

const TIPO_REUNIAO_LABEL: Record<Reuniao["tipo"], string> = {
  pedagogica: "Pedagógica",
  familiar: "Familiar",
  multiprofissional: "Multiprofissional",
  formacao: "Formação",
  outra: "Outra",
};

function cabecalhoDoc(): Paragraph[] {
  return [
    new Paragraph({
      children: [
        new TextRun({
          text: "Controle AEE",
          bold: true,
          size: 32,
          color: AZUL_PETROLEO,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "Rafaela Dias — Atendimento Educacional Especializado",
          size: 20,
          color: "4A6080",
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Documento gerado em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`,
          size: 18,
          color: "8FA3BC",
          italics: true,
        }),
      ],
    }),
    new Paragraph({ text: "" }),
  ];
}

function linhaTabela(
  celulas: string[],
  ehCabecalho = false
): TableRow {
  return new TableRow({
    tableHeader: ehCabecalho,
    children: celulas.map(
      (texto) =>
        new TableCell({
          shading: ehCabecalho
            ? { type: ShadingType.SOLID, color: AZUL_PETROLEO }
            : undefined,
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: texto,
                  bold: ehCabecalho,
                  color: ehCabecalho ? "FFFFFF" : "1A2B45",
                  size: 18,
                }),
              ],
            }),
          ],
          borders: {
            top: { style: BorderStyle.SINGLE, size: 1, color: "D1E3F0" },
            bottom: { style: BorderStyle.SINGLE, size: 1, color: "D1E3F0" },
            left: { style: BorderStyle.SINGLE, size: 1, color: "D1E3F0" },
            right: { style: BorderStyle.SINGLE, size: 1, color: "D1E3F0" },
          },
        })
    ),
  });
}

export async function exportarRelatorioAtendimentosDocx(
  titulo: string,
  periodo: string,
  sessoes: Sessao[],
  criancasMap: Record<string, string>
) {
  const tabela = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      linhaTabela(["Data", "Criança", "Tipo", "Duração", "Presença"], true),
      ...sessoes.map((s) =>
        linhaTabela([
          format(parseDataLocal(s.data), "dd/MM/yyyy", { locale: ptBR }),
          criancasMap[s.criancaId] ?? s.criancaId,
          s.tipo,
          `${s.duracao} min`,
          s.presente ? "✓ Presente" : `✗ Falta${s.motivoFalta ? ` (${s.motivoFalta})` : ""}`,
        ])
      ),
    ],
  });

  const doc = new Document({
    sections: [
      {
        children: [
          ...cabecalhoDoc(),
          new Paragraph({
            text: titulo,
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.LEFT,
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Período: ${periodo}`, size: 20, color: "4A6080" }),
            ],
          }),
          new Paragraph({ text: "" }),
          ...(sessoes.length === 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nenhuma sessão registrada.", size: 18, italics: true, color: "8FA3BC" }),
                  ],
                }),
              ]
            : [tabela]),
          new Paragraph({ text: "" }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Total de sessões: ${sessoes.length} | Presenças: ${sessoes.filter((s) => s.presente).length} | Faltas: ${sessoes.filter((s) => !s.presente).length}`,
                size: 18,
                bold: true,
                color: AZUL_PETROLEO,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBlob(doc);
  const url = URL.createObjectURL(buffer);
  const a = document.createElement("a");
  a.href = url;
  a.download = `relatorio_atendimentos_${Date.now()}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportarRelatorioObservacoesDocx(
  periodo: string,
  observacoes: Observacao[],
  criancasMap: Record<string, string>
) {
  const blocos = observacoes.flatMap((o) => [
    new Paragraph({
      spacing: { before: 200 },
      children: [
        new TextRun({ text: criancasMap[o.criancaId] ?? o.criancaId, bold: true, size: 22, color: AZUL_PETROLEO }),
        new TextRun({ text: `  —  ${rotuloPeriodo(o.inicio, o.fim)}`, size: 20, color: "4A6080" }),
      ],
    }),
    ...o.texto.split("\n").map((linha) => new Paragraph({ children: [new TextRun({ text: linha, size: 20 })] })),
  ]);

  const doc = new Document({
    sections: [
      {
        children: [
          ...cabecalhoDoc(),
          new Paragraph({ text: "Relatório de Observações", heading: HeadingLevel.HEADING_1, alignment: AlignmentType.LEFT }),
          new Paragraph({ children: [new TextRun({ text: `Período: ${periodo}`, size: 20, color: "4A6080" })] }),
          ...(blocos.length === 0
            ? [new Paragraph({ children: [new TextRun({ text: "Nenhuma observação no período.", size: 18, italics: true, color: "8FA3BC" })] })]
            : blocos),
        ],
      },
    ],
  });

  const buffer = await Packer.toBlob(doc);
  const url = URL.createObjectURL(buffer);
  const a = document.createElement("a");
  a.href = url;
  a.download = `relatorio_observacoes_${Date.now()}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportarFichaCriancaDocx(
  crianca: Crianca,
  sessoes: Sessao[],
  evolucoes: Evolucao[],
  reunioes: Reuniao[] = [],
  observacoes: Observacao[] = []
) {
  const tabelaSessoes = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      linhaTabela(["Data", "Tipo", "Duração", "Presença", "Anotações"], true),
      ...sessoes.map((s) =>
        linhaTabela([
          format(parseDataLocal(s.data), "dd/MM/yyyy", { locale: ptBR }),
          s.tipo,
          `${s.duracao} min`,
          s.presente ? "✓ Presente" : `✗ Falta`,
          s.anotacoes.trim() ? s.anotacoes : "-",
        ])
      ),
    ],
  });

  const doc = new Document({
    sections: [
      {
        children: [
          ...cabecalhoDoc(),
          new Paragraph({
            text: `Ficha: ${crianca.nome}`,
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [
              new TextRun({ text: `Escola: ${crianca.escola} — ${crianca.turma}`, size: 20 }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "Diagnóstico(s):", size: 20, bold: true }),
            ],
          }),
          ...(crianca.diagnosticos.length === 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nenhum diagnóstico informado.", size: 18, italics: true, color: "8FA3BC" }),
                  ],
                }),
              ]
            : crianca.diagnosticos.map(
                (d) =>
                  new Paragraph({
                    bullet: { level: 0 },
                    children: [new TextRun({ text: d, size: 18 })],
                  })
              )),
          new Paragraph({
            children: [
              new TextRun({
                text: `Status: ${crianca.status} | Início do acompanhamento: ${format(parseDataLocal(crianca.dataInicioAcompanhamento), "dd/MM/yyyy", { locale: ptBR })}`,
                size: 20,
              }),
            ],
          }),
          ...(crianca.serie || crianca.professorRegente
            ? [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: [
                        crianca.serie ? `Série: ${crianca.serie}` : null,
                        crianca.professorRegente ? `Professor(a) regente: ${crianca.professorRegente}` : null,
                      ].filter(Boolean).join("  |  "),
                      size: 20,
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({ text: "" }),
          ...(crianca.cids.length > 0 || (crianca.medicamentos?.length ?? 0) > 0 || (crianca.alergias?.length ?? 0) > 0
            ? [
                new Paragraph({ text: "Dados Clínicos", heading: HeadingLevel.HEADING_2 }),
                ...(crianca.cids.length > 0
                  ? [new Paragraph({ children: [new TextRun({ text: `CIDs: ${crianca.cids.join(", ")}`, size: 18 })] })]
                  : []),
                ...(crianca.medicamentos && crianca.medicamentos.length > 0
                  ? [new Paragraph({ children: [new TextRun({ text: `Medicamentos: ${crianca.medicamentos.join(", ")}`, size: 18 })] })]
                  : []),
                ...(crianca.alergias && crianca.alergias.length > 0
                  ? [new Paragraph({ children: [new TextRun({ text: `Alergias: ${crianca.alergias.join(", ")}`, size: 18 })] })]
                  : []),
                new Paragraph({ text: "" }),
              ]
            : []),
          ...(crianca.responsaveis.length > 0
            ? [
                new Paragraph({ text: "Responsáveis", heading: HeadingLevel.HEADING_2 }),
                ...crianca.responsaveis.map(
                  (r) =>
                    new Paragraph({
                      bullet: { level: 0 },
                      children: [
                        new TextRun({
                          text: `${r.nome} (${r.parentesco})${r.telefone ? ` — ${r.telefone}` : ""}`,
                          size: 18,
                        }),
                      ],
                    })
                ),
                new Paragraph({ text: "" }),
              ]
            : []),
          ...(crianca.observacoesImportantes?.trim()
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Observações Importantes", bold: true, size: 22, color: "F0A500" }),
                  ],
                }),
                new Paragraph({
                  children: [new TextRun({ text: crianca.observacoesImportantes, size: 18 })],
                }),
                new Paragraph({ text: "" }),
              ]
            : []),
          new Paragraph({ text: "Histórico de Sessões", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "" }),
          ...(sessoes.length === 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nenhuma sessão registrada.", size: 18, italics: true, color: "8FA3BC" }),
                  ],
                }),
              ]
            : [tabelaSessoes]),
          new Paragraph({ text: "" }),
          new Paragraph({ text: "Registros de Evolução", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "" }),
          ...(evolucoes.length === 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nenhum registro de evolução.", size: 18, italics: true, color: "8FA3BC" }),
                  ],
                }),
              ]
            : evolucoes.flatMap((e) => [
                new Paragraph({
                  children: [
                    new TextRun({ text: `${e.periodo}`, bold: true, size: 22, color: AZUL_PETROLEO }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: e.descricao.trim() ? e.descricao : "-", size: 18 }),
                  ],
                }),
                ...(e.areas.length > 0
                  ? [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: `Áreas: ${e.areas.join(", ")}`,
                            size: 18,
                            color: "4A6080",
                            italics: true,
                          }),
                        ],
                      }),
                    ]
                  : []),
                new Paragraph({ text: "" }),
              ])),
          new Paragraph({ text: "" }),
          ...(observacoes.length > 0
            ? [
                new Paragraph({ text: "Observações por período", heading: HeadingLevel.HEADING_2 }),
                new Paragraph({ text: "" }),
                ...[...observacoes].sort((a, b) => b.inicio.localeCompare(a.inicio)).flatMap((o) => [
                  new Paragraph({
                    children: [new TextRun({ text: rotuloPeriodo(o.inicio, o.fim).replace(/^./, (c) => c.toUpperCase()), bold: true, size: 22, color: AZUL_PETROLEO })],
                  }),
                  new Paragraph({ children: [new TextRun({ text: o.texto, size: 18 })] }),
                  new Paragraph({ text: "" }),
                ]),
                new Paragraph({ text: "" }),
              ]
            : []),
          new Paragraph({ text: "Reuniões", heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: "" }),
          ...(reunioes.length === 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nenhuma reunião registrada.", size: 18, italics: true, color: "8FA3BC" }),
                  ],
                }),
              ]
            : reunioes.flatMap((r) => {
                const detalhes = [
                  r.local ? `Local: ${r.local}` : null,
                  `Duração: ${r.duracao} min`,
                  r.participantes.length > 0 ? `Participantes: ${r.participantes.join(", ")}` : null,
                ].filter(Boolean).join("  |  ");

                return [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${TIPO_REUNIAO_LABEL[r.tipo]} — ${format(parseDataLocal(r.data), "dd/MM/yyyy", { locale: ptBR })} às ${r.hora}`,
                        bold: true,
                        size: 22,
                        color: AZUL_PETROLEO,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [new TextRun({ text: r.titulo, size: 18 })],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: detalhes, size: 18, color: "4A6080", italics: true }),
                    ],
                  }),
                  ...(r.anotacoes.trim()
                    ? [
                        new Paragraph({
                          children: [new TextRun({ text: r.anotacoes, size: 18 })],
                        }),
                      ]
                    : []),
                  new Paragraph({ text: "" }),
                ];
              })),
        ],
      },
    ],
  });

  const buffer = await Packer.toBlob(doc);
  const nomeArquivo = crianca.nome.trim().replace(/\s+/g, "_");
  const url = URL.createObjectURL(buffer);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ficha_${nomeArquivo}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
