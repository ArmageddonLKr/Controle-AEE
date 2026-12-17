"use client";

// Porteiro do app: sem login, mostra só a tela de entrada — nenhum dado
// das crianças é exibido. A proteção real dos dados na nuvem é feita no
// servidor (RLS + e-mail autorizado); isto é a porta de entrada visual.
import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Lock, Loader2, ShieldCheck } from "lucide-react";
import { entrar, useAuth } from "@/lib/auth";
import * as storage from "@/lib/storage";

// Salva em arquivo o que já existe neste aparelho (útil antes de qualquer mudança)
function baixarBackupLocal() {
  const pacote = {
    app: "Controle AEE",
    geradoEm: new Date().toISOString(),
    criancas: storage.getCriancas(),
    sessoes: storage.getSessoes(),
    evolucoes: storage.getEvolucoes(),
    reunioes: storage.getReunioesAll(),
    observacoes: storage.getObservacoes(),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(pacote, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `controle-aee-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function TelaDeLogin() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    const r = await entrar(email, senha);
    if (!r.ok) setErro(r.erro ?? "Não foi possível entrar.");
    setOcupado(false);
  }

  return (
    <main
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}
    >
      <form
        onSubmit={enviar}
        className="w-full max-w-sm rounded-2xl p-7 animate-in fade-in slide-in-from-bottom-2 duration-500"
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 12px 40px rgba(0,0,0,0.08)",
        }}
      >
        <div className="flex flex-col items-center text-center mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Controle-AEE/logo.svg" alt="" width={56} height={56} />
          <h1 className="mt-3 text-xl font-bold">Controle AEE</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Entre para acessar os dados das crianças
          </p>
        </div>

        <label htmlFor="email" className="block text-sm font-semibold mb-1">
          E-mail
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg px-3 py-2.5 text-sm mb-4 outline-none focus-visible:ring-2"
          style={{ background: "var(--bg-primary)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
        />

        <label htmlFor="senha" className="block text-sm font-semibold mb-1">
          Senha
        </label>
        <div className="relative mb-4">
          <input
            id="senha"
            type={ver ? "text" : "password"}
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className="w-full rounded-lg px-3 py-2.5 pr-11 text-sm outline-none focus-visible:ring-2"
            style={{ background: "var(--bg-primary)", border: "1px solid var(--border)", color: "var(--text-primary)" }}
          />
          <button
            type="button"
            onClick={() => setVer((v) => !v)}
            aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md"
            style={{ color: "var(--text-muted)" }}
          >
            {ver ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <div aria-live="polite" className="min-h-[1.25rem] mb-2">
          {erro && (
            <p role="alert" className="text-sm font-medium" style={{ color: "var(--danger)" }}>
              {erro}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={ocupado}
          className="w-full rounded-lg py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-70"
          style={{ background: "var(--bg-sidebar)", color: "#fff" }}
        >
          {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
          {ocupado ? "Entrando…" : "Entrar"}
        </button>

        <button
          type="button"
          onClick={baixarBackupLocal}
          className="mt-4 w-full text-center text-xs underline"
          style={{ color: "var(--text-secondary)" }}
        >
          Baixar cópia dos dados salvos neste aparelho
        </button>

        <p
          className="mt-4 flex items-start gap-2 text-xs leading-relaxed"
          style={{ color: "var(--text-muted)" }}
        >
          <ShieldCheck size={14} className="shrink-0 mt-0.5" />
          Acesso restrito. Os dados são sensíveis (crianças) e protegidos pela LGPD.
        </p>
      </form>
    </main>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const estado = useAuth();

  if (estado === "carregando") {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--bg-primary)" }}
        role="status"
        aria-label="Carregando"
      >
        <Loader2 className="animate-spin" style={{ color: "var(--accent-primary)" }} />
      </div>
    );
  }
  if (estado === "deslogada") return <TelaDeLogin />;
  return <>{children}</>;
}
