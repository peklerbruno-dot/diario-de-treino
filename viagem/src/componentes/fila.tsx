"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

/**
 * A fila do modo sem internet. Despesa lançada sem sinal fica guardada no
 * celular (localStorage) e sobe sozinha quando a conexão volta — ao abrir o
 * app, ao voltar o sinal, ou a cada 30 s enquanto houver algo esperando. O
 * `idCliente` de cada uma impede que um reenvio duplique.
 */

type Item = { id: string; grupoId: string; campos: Record<string, string>; criadoEm: number; erro?: string };
const CHAVE = "racha-fila";
const EVENTO = "racha-fila-mudou";

function ler(): Item[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "[]");
  } catch {
    return [];
  }
}
function gravar(itens: Item[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
  } catch {
    /* sem armazenamento: nada a fazer */
  }
  window.dispatchEvent(new Event(EVENTO));
}

/** Guarda uma despesa para enviar depois. A foto do recibo não vai (não cabe). */
export function guardarNaFila(grupoId: string, campos: Record<string, string>): boolean {
  try {
    const id = campos.idCliente || crypto.randomUUID();
    const { recibo: _recibo, ...semFoto } = campos;
    gravar([...ler().filter((i) => i.id !== id), { id, grupoId, campos: { ...semFoto, idCliente: id }, criadoEm: Date.now() }]);
    return true;
  } catch {
    return false;
  }
}

export function Fila() {
  const router = useRouter();
  const [itens, setItens] = useState<Item[]>([]);
  const [online, setOnline] = useState(true);

  const enviar = useCallback(async () => {
    const pendentes = ler().filter((i) => !i.erro);
    if (!pendentes.length || !navigator.onLine) return;
    let mudou = false;
    for (const item of pendentes) {
      try {
        const r = await fetch(`/api/g/${item.grupoId}/despesas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item.campos),
        });
        const atual = ler();
        if (r.ok) {
          gravar(atual.filter((i) => i.id !== item.id));
          mudou = true;
        } else if (r.status === 422 || r.status === 403) {
          const j = (await r.json().catch(() => ({}))) as { erro?: string };
          gravar(atual.map((i) => (i.id === item.id ? { ...i, erro: j.erro ?? "Não deu para salvar." } : i)));
        } else {
          break; // servidor fora ou sessão vencida: tenta mais tarde
        }
      } catch {
        break; // caiu a rede no meio
      }
    }
    if (mudou) router.refresh();
  }, [router]);

  useEffect(() => {
    const atualizar = () => {
      setItens(ler());
      setOnline(navigator.onLine);
    };
    atualizar();
    enviar();
    const aoVoltar = () => {
      atualizar();
      enviar();
    };
    window.addEventListener("online", aoVoltar);
    window.addEventListener("offline", atualizar);
    window.addEventListener(EVENTO, atualizar);
    const relogio = setInterval(enviar, 30_000);
    return () => {
      window.removeEventListener("online", aoVoltar);
      window.removeEventListener("offline", atualizar);
      window.removeEventListener(EVENTO, atualizar);
      clearInterval(relogio);
    };
  }, [enviar]);

  const esperando = itens.filter((i) => !i.erro);
  const comErro = itens.filter((i) => i.erro);
  if (online && itens.length === 0) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]" role="status">
      <div className="mx-auto max-w-xl space-y-1 px-3 pt-2">
        {!online && (
          <div className="rounded-folha bg-ambar-fraco px-3 py-2 text-[14px] text-ambar shadow-cartao">
            📶 Sem internet — mostrando o que já estava salvo no celular.
          </div>
        )}
        {esperando.length > 0 && (
          <div className="rounded-folha bg-realce-fraco px-3 py-2 text-[14px] shadow-cartao">
            ⏳ {esperando.length} {esperando.length === 1 ? "despesa esperando" : "despesas esperando"} a internet para subir.
          </div>
        )}
        {comErro.map((i) => (
          <div key={i.id} className="flex items-center gap-2 rounded-folha bg-vermelho-fraco px-3 py-2 text-[14px] text-vermelho shadow-cartao">
            <span className="flex-1">“{i.campos.descricao}” não subiu: {i.erro}</span>
            <button type="button" onClick={() => gravar(ler().filter((x) => x.id !== i.id))} className="min-h-[44px] font-semibold">
              Descartar
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Registra o service worker (offline e avisos). Uma vez por abertura do app. */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
