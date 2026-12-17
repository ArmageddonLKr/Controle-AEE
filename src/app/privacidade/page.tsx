// Política de privacidade e LGPD — texto-modelo.
// Recomenda-se revisão por profissional jurídico antes de uso formal.
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const secoes: { titulo: string; itens: string[] }[] = [
  {
    titulo: "Quem é a responsável",
    itens: [
      "Rafaela Dias, psicóloga, é a controladora dos dados registrados neste sistema, usado exclusivamente no seu trabalho de Atendimento Educacional Especializado (AEE).",
    ],
  },
  {
    titulo: "Quais dados são tratados",
    itens: [
      "Dados de crianças e adolescentes: nome, data de nascimento, escola, turma, diagnósticos/CID, medicamentos, alergias e observações.",
      "Dados dos responsáveis: nome, parentesco, telefone e e-mail.",
      "Registros de trabalho: sessões, evoluções, reuniões e anotações.",
      "Dados de saúde e de menores são dados pessoais sensíveis (LGPD, arts. 11 e 14) e recebem o nível máximo de cuidado.",
    ],
  },
  {
    titulo: "Para que servem",
    itens: [
      "Exclusivamente para o acompanhamento psicopedagógico das crianças atendidas, organização da agenda e emissão de relatórios profissionais.",
      "Os dados não são vendidos, não são usados para publicidade e não são compartilhados com terceiros, salvo obrigação legal ou autorização dos responsáveis.",
    ],
  },
  {
    titulo: "Onde ficam guardados",
    itens: [
      "No próprio aparelho (armazenamento local do navegador), para funcionar sem internet.",
      "Em banco de dados na nuvem (Supabase), acessível apenas mediante login individual e e-mail previamente autorizado. As tabelas não têm acesso público.",
      "O sistema não usa cookies de rastreamento, anúncios nem ferramentas de análise de terceiros.",
    ],
  },
  {
    titulo: "Como protegemos",
    itens: [
      "Login com e-mail e senha; sessão encerrada ao sair, com limpeza dos dados do aparelho.",
      "Controle de acesso no servidor (RLS), limites de requisição e política de segurança de conteúdo (CSP).",
      "Exclusões exigem confirmação segurando o botão, para evitar perda acidental.",
      "O site é privado: não é indexado por buscadores.",
    ],
  },
  {
    titulo: "Direitos dos titulares e responsáveis (LGPD, art. 18)",
    itens: [
      "Confirmar a existência de tratamento, acessar, corrigir, anonimizar, exportar ou solicitar a exclusão dos dados.",
      "O backup completo pode ser baixado em Configurações → Seus dados. A exclusão de um cadastro apaga também sessões e evoluções ligadas a ele.",
      "Solicitações podem ser feitas diretamente à psicóloga responsável.",
    ],
  },
  {
    titulo: "Por quanto tempo",
    itens: [
      "Pelo período necessário ao acompanhamento e ao cumprimento de obrigações profissionais aplicáveis (como as do Conselho de Psicologia). Depois disso, os dados são eliminados.",
    ],
  },
];

export default function PrivacidadePage() {
  return (
    <article style={{ maxWidth: 720, color: "var(--text-primary)" }}>
      <Link
        href="/configuracoes"
        className="inline-flex items-center gap-1.5 text-sm mb-4"
        style={{ color: "var(--accent-primary)" }}
      >
        <ArrowLeft size={15} /> Voltar às configurações
      </Link>
      <h1 className="text-2xl font-bold mb-1">Privacidade e LGPD</h1>
      <p className="text-sm mb-6" style={{ color: "var(--text-secondary)" }}>
        Como o Controle AEE trata os dados das crianças e das famílias.
      </p>

      <div className="space-y-6">
        {secoes.map((s) => (
          <section key={s.titulo}>
            <h2 className="text-base font-bold mb-2">{s.titulo}</h2>
            <ul className="space-y-1.5 list-disc pl-5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {s.itens.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-8 text-xs" style={{ color: "var(--text-muted)" }}>
        Texto-modelo informativo. Para uso formal (termo de consentimento dos responsáveis), recomenda-se revisão
        por profissional jurídico.
      </p>
    </article>
  );
}
