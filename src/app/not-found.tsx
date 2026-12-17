import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NaoEncontrada() {
  return (
    <div className="py-16 text-center" style={{ color: "var(--text-primary)" }}>
      <SearchX className="mx-auto mb-3" size={40} style={{ color: "var(--accent-primary)" }} />
      <h1 className="text-xl font-bold mb-1">Página não encontrada</h1>
      <p className="text-sm mb-5" style={{ color: "var(--text-secondary)" }}>
        O endereço pode ter mudado ou não existe.
      </p>
      <Link
        href="/"
        className="inline-flex rounded-lg px-4 py-2 text-sm font-bold"
        style={{ background: "var(--bg-sidebar)", color: "#fff" }}
      >
        Voltar ao início
      </Link>
    </div>
  );
}
