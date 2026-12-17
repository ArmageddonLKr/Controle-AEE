"use client";

// "Segurar pra confirmar": ações destrutivas exigem manter o botão pressionado.
// Evita exclusão por toque acidental (window.confirm é fácil de aceitar sem ler).
// Funciona também por teclado: segure Enter ou Espaço.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const DURACAO_MS = 900;

function BotaoSegurar({ rotulo, onConfirmar }: { rotulo: string; onConfirmar: () => void }) {
  const [progresso, setProgresso] = useState(0);
  const inicio = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const concluido = useRef(false);

  function parar() {
    inicio.current = null;
    if (raf.current) cancelAnimationFrame(raf.current);
    if (!concluido.current) setProgresso(0);
  }

  function passo(t: number) {
    if (inicio.current === null) return;
    const p = Math.min(1, (t - inicio.current) / DURACAO_MS);
    setProgresso(p);
    if (p >= 1) {
      concluido.current = true;
      navigator.vibrate?.(30);
      onConfirmar();
      return;
    }
    raf.current = requestAnimationFrame(passo);
  }

  function comecar() {
    if (concluido.current || inicio.current !== null) return;
    inicio.current = performance.now();
    raf.current = requestAnimationFrame(passo);
  }

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  return (
    <button
      type="button"
      onPointerDown={comecar}
      onPointerUp={parar}
      onPointerLeave={parar}
      onPointerCancel={parar}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); comecar(); } }}
      onKeyUp={parar}
      onBlur={parar}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`${rotulo} (mantenha pressionado)`}
      className="relative w-full overflow-hidden rounded-lg py-3 text-sm font-bold select-none touch-none"
      style={{ background: "color-mix(in srgb, var(--danger) 14%, transparent)", color: "var(--danger)", border: "1px solid var(--danger)" }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0"
        style={{ width: `${progresso * 100}%`, background: "var(--danger)", opacity: 0.9 }}
      />
      <span className="relative z-10" style={{ color: progresso > 0.5 ? "#fff" : undefined }}>
        {progresso > 0 ? "Segure até o fim…" : rotulo}
      </span>
    </button>
  );
}

interface Props {
  titulo: string;
  descricao: string;
  rotulo?: string;
  onConfirmar: () => void;
  /** Elemento que abre o diálogo. Padrão: botão de lixeira. */
  trigger?: ReactNode;
  tituloBotao?: string;
}

export function ConfirmarExclusao({
  titulo,
  descricao,
  rotulo = "Segure para excluir",
  onConfirmar,
  trigger,
  tituloBotao = "Excluir",
}: Props) {
  const [aberto, setAberto] = useState(false);
  return (
    // O wrapper impede que cliques (inclusive os do diálogo, que "borbulham" pela
    // árvore React) acionem cartões clicáveis em volta do botão.
    <span className="contents" onClick={(e) => e.stopPropagation()}>
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            title={tituloBotao}
            aria-label={tituloBotao}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <BotaoSegurar
          rotulo={rotulo}
          onConfirmar={() => {
            setAberto(false);
            onConfirmar();
          }}
        />
        <Button variant="outline" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </DialogContent>
    </Dialog>
    </span>
  );
}
