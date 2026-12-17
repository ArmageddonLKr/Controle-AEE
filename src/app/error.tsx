"use client";

// Tela de erro amigável: se algo quebrar, a usuária não vê página em branco.
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="py-16 text-center" style={{ color: "var(--text-primary)" }}>
      <AlertTriangle className="mx-auto mb-3" size={40} style={{ color: "var(--warning)" }} />
      <h1 className="text-xl font-bold mb-1">Algo não saiu como esperado</h1>
      <p className="text-sm mb-5" style={{ color: "var(--text-secondary)" }}>
        Seus dados estão salvos. Tente carregar a página de novo.
      </p>
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold"
        style={{ background: "var(--bg-sidebar)", color: "#fff" }}
      >
        <RotateCcw size={15} /> Tentar novamente
      </button>
    </div>
  );
}
