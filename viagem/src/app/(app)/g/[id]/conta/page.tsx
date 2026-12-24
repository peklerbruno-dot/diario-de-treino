import Link from "next/link";
import { exigirMembro } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";
import { curta } from "@/lib/datas";
import { formatar } from "@/lib/dinheiro";
import { primeiroNome } from "@/lib/cores";
import { Avatar, Cabecalho, Pagina, Secao } from "@/componentes/pecas";

export const metadata = { title: "Sua conta no grupo" };

type Item = { id: string; nome: string; data: string; valor: number; href: string };

/** O saldo de quem olha, aberto: cada parcela da soma e as despesas dela. */
export default async function MinhaConta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const c = await contasDoGrupo(id, grupo.simplificar);
  const dinheiro = (v: number) => formatar(Math.abs(v), grupo.moedaBase);
  const membro = (mid: string) => c.membros.find((m) => m.id === mid);
  const nome = (mid: string) => primeiroNome(membro(mid)?.nome ?? "?");
  const liquido = c.saldos.find((s) => s.membroId === eu.id)?.liquido ?? 0;

  const despesas = (sinal: 1 | -1): Item[] =>
    c.despesas
      .filter((d) => (d.efeitos[eu.id] ?? 0) * sinal > 0)
      .map((d) => ({ id: d.id, nome: d.descricao, data: d.data, valor: Math.abs(d.efeitos[eu.id]), href: `/g/${id}/d/${d.id}` }));
  const pagamentos = (recebi: boolean): Item[] =>
    c.pagamentos
      .filter((p) => (recebi ? p.paraId : p.deId) === eu.id)
      .map((p) => ({ id: p.id, nome: recebi ? `${nome(p.deId)} te pagou` : `Você pagou ${nome(p.paraId)}`, data: p.data, valor: p.valor, href: `/g/${id}/saldos#acerto-${p.id}` }));

  const parcelas = [
    { titulo: "Você pagou pelos outros", sinal: 1, itens: despesas(1) },
    { titulo: "Já te pagaram de volta", sinal: -1, itens: pagamentos(true) },
    { titulo: "Sua parte no que os outros pagaram", sinal: -1, itens: despesas(-1) },
    { titulo: "Você já pagou de volta", sinal: 1, itens: pagamentos(false) },
  ].filter((p) => p.itens.length);

  const diretas = c.pares.filter((p) => p.deId === eu.id || p.paraId === eu.id);
  const doApp = c.transferencias.filter((t) => t.deId === eu.id || t.paraId === eu.id);
  const frase = (t: { deId: string; paraId: string; valor: number }) =>
    t.deId === eu.id ? `você paga ${dinheiro(t.valor)} a ${nome(t.paraId)}` : `${nome(t.deId)} te paga ${dinheiro(t.valor)}`;

  return (
    <Pagina abas>
      <Cabecalho titulo="Sua conta" voltar={`/g/${id}`} subtitulo={grupo.nome} />

      <section className="comanda px-5 pb-6 pt-3" aria-label="A soma do seu saldo">
        <ul className="divide-y divide-dashed divide-regua">
          {parcelas.map((p) => (
            <li key={p.titulo}>
              <details className="group">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 py-2 text-[15px] [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1 leading-snug">
                    {p.titulo} <span aria-hidden className="inline-block text-realce transition group-open:rotate-180">▾</span>
                  </span>
                  <span className="numero shrink-0 font-semibold">{p.sinal > 0 ? "+" : "−"} {dinheiro(p.itens.reduce((a, i) => a + i.valor, 0))}</span>
                </summary>
                <ul className="pb-3 text-[14px] text-grafite">
                  {p.itens.map((i) => (
                    <li key={i.id}>
                      <Link href={i.href} className="flex min-h-[44px] items-center justify-between gap-3">
                        <span className="min-w-0 break-words">{i.nome} <span className="whitespace-nowrap text-fosco">{curta(i.data)}</span></span>
                        <span className="numero shrink-0">{dinheiro(i.valor)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
        <div className={`flex items-baseline justify-between gap-3 border-t-2 border-tinta pt-3 ${liquido > 0 ? "text-verde" : liquido < 0 ? "text-laranja" : ""}`}>
          <span className="text-[15px] font-semibold">{liquido > 0 ? "Te devem" : liquido < 0 ? "Você deve" : "Você está quite"}</span>
          <span className="valor text-[26px]">{dinheiro(liquido)}</span>
        </div>
      </section>

      {diretas.length > 0 && (
        <Secao titulo="Com cada pessoa">
          <ul className="cartao divide-y divide-linha">
            {diretas.map((p) => {
              const devo = p.deId === eu.id;
              const x = membro(devo ? p.paraId : p.deId);
              return (
                <li key={x?.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                  <Avatar nome={x?.nome ?? "?"} cor={x?.cor ?? "#999"} foto={x?.foto} />
                  <span className="min-w-0 flex-1 text-[15px]">{devo ? <>Você deve a <strong>{nome(p.paraId)}</strong></> : <><strong>{nome(p.deId)}</strong> te deve</>}</span>
                  <span className={`numero font-semibold ${devo ? "text-laranja" : "text-verde"}`}>{dinheiro(p.valor)}</span>
                </li>
              );
            })}
          </ul>
          {grupo.simplificar && (
            <p className="mt-2 px-1 text-[14px] text-fosco">
              Com o Simplificar ligado, o app junta tudo isso em menos Pix: {doApp.length ? doApp.map(frase).join("; ") : "você não precisa pagar nem receber nada"}. O total é o mesmo.{" "}
              <Link href={`/g/${id}/saldos`} className="font-semibold text-realce underline underline-offset-2">Ver em Saldos</Link>
            </p>
          )}
        </Secao>
      )}
    </Pagina>
  );
}
