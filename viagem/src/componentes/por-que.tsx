import { origensDoPar, type Transferencia } from "@/lib/contas";
import Link from "next/link";
import { formatar } from "@/lib/dinheiro";
import { primeiroNome } from "@/lib/cores";
import type { ContasDoGrupo } from "@/lib/grupos";
import { Avatar } from "./pecas";

/**
 * "Por quê?" em cada linha de Quem paga quem: de quais despesas a dívida vem
 * e, quando a simplificação muda o destino do Pix, o antes e o depois.
 */
export function PorQue({ contas: c, transferencia: t, simplificado, euId, moeda, registrar, children }: {
  contas: ContasDoGrupo;
  transferencia: Transferencia;
  simplificado: boolean;
  euId: string;
  moeda: string;
  /** Para registrar o pagamento de outra pessoa. */
  registrar?: string;
  /** A linha em si, que abre e fecha a explicação. */
  children: React.ReactNode;
}) {
  const membro = (id: string) => c.membros.find((x) => x.id === id);
  const nome = (id: string) => (id === euId ? "você" : primeiroNome(membro(id)?.nome ?? "?"));
  const inicio = (id: string) => (id === euId ? "Você" : nome(id));
  const dinheiro = (v: number) => formatar(v, moeda);

  const devedor = t.deId;
  const saldo = c.saldos.find((s) => s.membroId === devedor);
  const credor = c.saldos.find((s) => s.membroId === t.paraId);
  const deve = simplificado ? c.pares.filter((p) => p.deId === devedor) : [t];
  const recebe = simplificado ? c.pares.filter((p) => p.paraId === devedor) : [];
  const depois = c.transferencias.filter((p) => p.deId === devedor);
  // A simplificação só precisa de explicação se mudou alguma coisa para ele.
  const mudou = simplificado && !(
    recebe.length === 0 && deve.length === depois.length &&
    deve.every((a) => depois.some((b) => b.paraId === a.paraId && b.valor === a.valor))
  );

  const origens = (p: Transferencia) => (
    <ul className="mt-1 space-y-1 border-l-2 border-regua pl-3 text-[13px] text-fosco">
      {origensDoPar(p.deId, p.paraId, c.paraSaldo, c.pagamentos).map((o) => (
        <li key={`${o.tipo}-${o.indice}`} className="flex justify-between gap-3">
          <span className="min-w-0 break-words">
            {o.tipo === "despesa" ? c.despesas[o.indice].descricao : `Pix de ${nome(c.pagamentos[o.indice].deId)} para ${nome(c.pagamentos[o.indice].paraId)}`}
          </span>
          <span className="numero shrink-0">{o.valor < 0 ? "− " : ""}{dinheiro(Math.abs(o.valor))}</span>
        </li>
      ))}
    </ul>
  );

  const seta = (p: Transferencia, i: number) => {
    const sai = p.deId === devedor;
    const outro = sai ? p.paraId : p.deId;
    const x = membro(outro);
    return (
      <li key={i} className="flex items-center gap-2">
        <span className="text-[17px] text-fosco" aria-label={sai ? "paga" : "recebe de"}>{sai ? "→" : "←"}</span>
        <Avatar nome={x?.nome ?? "?"} cor={x?.cor ?? "#999"} foto={x?.foto} tamanho={26} />
        <span className="min-w-0 text-[13px] leading-tight">
          <span className="block truncate font-semibold">{inicio(outro)}</span>
          <span className="numero whitespace-nowrap">{dinheiro(p.valor)}</span>
        </span>
      </li>
    );
  };
  const quadro = (titulo: string, linhas: Transferencia[]) => (
    <div className="min-w-0 rounded-folha border border-linha p-3">
      <p className="mb-2 text-[13px] font-semibold text-grafite">{titulo}: {linhas.length} Pix</p>
      <ul className="space-y-2.5">{linhas.map(seta)}</ul>
    </div>
  );

  return (
    <details className="group">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden">
        {children}
      </summary>

      {registrar && <Link href={registrar} className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-realce">Registrar pagamento</Link>}
      <div className="mt-2 space-y-4 rounded-folha bg-cartao p-3.5 text-[14px]">
        <div>
          <p className="font-semibold">De onde vem a dívida</p>
          {simplificado && saldo && (
            <p className="mt-1 text-grafite">
              {inicio(devedor)} consumiu {dinheiro(saldo.consumiu)} e {saldo.pagou ? `pagou ${dinheiro(saldo.pagou)} em despesas` : "não pagou nenhuma despesa"}
              {saldo.acertou > 0 && `, e já acertou ${dinheiro(saldo.acertou)}`}
              {saldo.acertou < 0 && `, e já recebeu ${dinheiro(-saldo.acertou)} em acertos`}
              . Falta pagar <strong className="whitespace-nowrap">{dinheiro(-saldo.liquido)}</strong>.
            </p>
          )}
          <ul className="mt-2.5 space-y-3">
            {deve.map((p) => (
              <li key={p.paraId}>
                <p className="flex justify-between gap-3">
                  <span>{inicio(devedor)} deve a {nome(p.paraId)}</span>
                  <strong className="numero shrink-0">{dinheiro(p.valor)}</strong>
                </p>
                {origens(p)}
              </li>
            ))}
            {recebe.map((p) => (
              <li key={p.deId}>
                <p className="flex justify-between gap-3">
                  <span>{inicio(p.deId)} deve a {nome(devedor)} (desconta)</span>
                  <strong className="numero shrink-0">− {dinheiro(p.valor)}</strong>
                </p>
                {origens(p)}
              </li>
            ))}
          </ul>
        </div>

        {mudou && (
          <div>
            <p className="font-semibold">Por que o Pix vai para {nome(t.paraId)}</p>
            <p className="mt-1 text-grafite">
              {t.paraId === euId ? "Você tem" : `${inicio(t.paraId)} tem`} {dinheiro(credor?.liquido ?? 0)} a receber do grupo. O app junta as dívidas de todos para fazer menos Pix, e o de {nome(devedor)} vai para lá.
              Ninguém paga nem recebe a mais por isso.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {quadro("Sem simplificar", [...deve, ...recebe])}
              {quadro("Simplificado", depois)}
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
