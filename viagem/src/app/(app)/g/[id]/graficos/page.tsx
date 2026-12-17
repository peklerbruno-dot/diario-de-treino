import { exigirMembro } from "@/lib/auth";
import { contasDoGrupo } from "@/lib/grupos";
import { formatar } from "@/lib/dinheiro";
import { infoCategoriaDeDespesa, naBase } from "@/lib/contas";
import { mesPorExtenso } from "@/lib/datas";
import { primeiroNome } from "@/lib/cores";
import { Avatar, Cabecalho, Pagina, Secao, Vazio } from "@/componentes/pecas";

export const metadata = { title: "Gráficos" };

/** Uma barra horizontal com o rótulo e o valor escritos — o número nunca depende só do tamanho. */
function Barra({ rotulo, valor, maximo, moeda, cor = "bg-realce", extra }: { rotulo: React.ReactNode; valor: number; maximo: number; moeda: string; cor?: string; extra?: string }) {
  const pct = maximo > 0 ? Math.max(2, Math.round((valor / maximo) * 100)) : 0;
  return (
    <li className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate">{rotulo}</span>
        <span className="numero shrink-0 font-semibold">{formatar(valor, moeda)}{extra && <span className="ml-1 font-normal text-fosco">{extra}</span>}</span>
      </div>
      <div className="mt-1.5 h-2 rounded-full bg-linha">
        <div className={`h-2 rounded-full ${cor}`} style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

export default async function Graficos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { eu, grupo } = await exigirMembro(id);
  const c = await contasDoGrupo(id, grupo.simplificar);
  const base = grupo.moedaBase;
  if (!c.despesas.length) {
    return (
      <Pagina abas>
        <Cabecalho titulo="Gráficos" voltar={`/g/${id}`} subtitulo={grupo.nome} />
        <Vazio emoji="📊" titulo="Ainda não há o que mostrar">Os gráficos aparecem depois das primeiras despesas.</Vazio>
      </Pagina>
    );
  }

  const porCategoria = new Map<string, { total: number; meu: number }>();
  const porMes = new Map<string, number>();
  for (const d of c.despesas) {
    const minhaParte = naBase({ ...d, partes: d.partes }).partes.find((p) => p.membroId === eu.id)?.valor ?? 0;
    const atual = porCategoria.get(d.categoria) ?? { total: 0, meu: 0 };
    porCategoria.set(d.categoria, { total: atual.total + d.naBase, meu: atual.meu + minhaParte });
    porMes.set(d.data.slice(0, 7), (porMes.get(d.data.slice(0, 7)) ?? 0) + d.naBase);
  }
  const categorias = [...porCategoria.entries()].sort((a, b) => b[1].total - a[1].total);
  const meses = [...porMes.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const meu = c.saldos.find((s) => s.membroId === eu.id);
  const maiorCat = Math.max(...categorias.map(([, v]) => v.total));
  const maiorMes = Math.max(...meses.map(([, v]) => v));
  const maiorPessoa = Math.max(...c.saldos.map((s) => Math.max(s.pagou, s.consumiu)));

  return (
    <Pagina abas>
      <Cabecalho titulo="Gráficos" voltar={`/g/${id}`} subtitulo={grupo.nome} />

      <section className="grid grid-cols-2 gap-3">
        <div className="cartao p-4">
          <p className="text-[13px] font-semibold text-fosco">O grupo gastou</p>
          <p className="numero mt-1 font-titulo text-[22px] font-bold">{formatar(c.total, base)}</p>
        </div>
        <div className="cartao p-4">
          <p className="text-[13px] font-semibold text-fosco">Sua parte</p>
          <p className="numero mt-1 font-titulo text-[22px] font-bold">{formatar(meu?.consumiu ?? 0, base)}</p>
          {c.total > 0 && <p className="text-[13px] text-fosco">{Math.round(((meu?.consumiu ?? 0) / c.total) * 100)}% do total</p>}
        </div>
      </section>

      <Secao titulo="Por categoria">
        <ul className="cartao divide-y divide-linha">
          {categorias.map(([cat, v]) => {
            const info = infoCategoriaDeDespesa(cat);
            return <Barra key={cat} rotulo={<>{info.emoji} {info.nome}</>} valor={v.total} maximo={maiorCat} moeda={base} extra={v.meu ? `· sua ${formatar(v.meu, base)}` : undefined} />;
          })}
        </ul>
      </Secao>

      {meses.length > 1 && (
        <Secao titulo="Por mês">
          <ul className="cartao divide-y divide-linha">
            {meses.map(([mes, v]) => <Barra key={mes} rotulo={mesPorExtenso(mes)} valor={v} maximo={maiorMes} moeda={base} />)}
          </ul>
        </Secao>
      )}

      <Secao titulo="Quem pagou e quem consumiu">
        <ul className="cartao divide-y divide-linha">
          {c.saldos
            .filter((s) => s.pagou || s.consumiu)
            .sort((a, b) => b.pagou - a.pagou)
            .map((s) => {
              const m = c.membros.find((x) => x.id === s.membroId);
              return (
                <li key={s.membroId} className="px-4 py-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Avatar nome={m?.nome ?? "?"} cor={m?.cor ?? "#999"} foto={m?.foto} tamanho={26} />
                    <span className="font-semibold">{s.membroId === eu.id ? "Você" : primeiroNome(m?.nome ?? "?")}</span>
                  </div>
                  {[
                    ["pagou", s.pagou, "bg-realce"],
                    ["consumiu", s.consumiu, "bg-laranja"],
                  ].map(([r, v, cor]) => (
                    <div key={r as string} className="flex items-center gap-2 text-[13px]">
                      <span className="w-16 text-fosco">{r}</span>
                      <div className="h-2 flex-1 rounded-full bg-linha">
                        <div className={`h-2 rounded-full ${cor}`} style={{ width: `${maiorPessoa ? Math.max(1, Math.round(((v as number) / maiorPessoa) * 100)) : 0}%` }} />
                      </div>
                      <span className="numero w-24 text-right">{formatar(v as number, base)}</span>
                    </div>
                  ))}
                </li>
              );
            })}
        </ul>
      </Secao>
    </Pagina>
  );
}
