"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { juntarPessoas } from "@/acoes/grupos";

/**
 * Para quem não tem conta: "é a mesma pessoa que…". Junta tudo dela em outra
 * pessoa do grupo — o jeito de desfazer uma duplicata (uma importação que não
 * reconheceu o nome, alguém posto duas vezes).
 */
export function Juntar({ grupoId, membroId, nome, outros }: { grupoId: string; membroId: string; nome: string; outros: { id: string; nome: string }[] }) {
  const router = useRouter();
  const [alvo, setAlvo] = useState("");
  const [estado, setEstado] = useState<{ erro?: string; carregando?: boolean }>({});
  return (
    <div className="w-full space-y-2 rounded-folha border border-dashed border-regua p-3 text-[14px]">
      <label className="block">
        <span className="block text-grafite">“{nome}” é, na verdade, a mesma pessoa que…</span>
        <select value={alvo} onChange={(e) => setAlvo(e.target.value)} className="campo mt-1.5 py-2">
          <option value="">Escolha</option>
          {outros.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
        </select>
      </label>
      {alvo && (
        <button
          type="button"
          disabled={estado.carregando}
          onClick={async () => {
            const para = outros.find((o) => o.id === alvo)?.nome ?? "";
            if (!window.confirm(`Juntar “${nome}” com ${para}? Tudo que estava em “${nome}” passa para ${para}. Não tem volta.`)) return;
            setEstado({ carregando: true });
            const r = await juntarPessoas(grupoId, membroId, alvo).catch(() => ({ erro: "Sem conexão agora." }));
            if ("ok" in r && r.ok) router.refresh();
            else setEstado({ erro: r.erro });
          }}
          className="botao min-h-[40px] px-4 text-[14px]"
        >
          {estado.carregando ? "Juntando…" : "Juntar as duas"}
        </button>
      )}
      {estado.erro && <p className="text-ambar">{estado.erro}</p>}
    </div>
  );
}
