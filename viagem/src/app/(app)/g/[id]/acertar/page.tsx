import { abrirGrupo } from "@/lib/grupos";
import { ehData, hoje } from "@/lib/datas";
import { formatar } from "@/lib/dinheiro";
import { codigoPix } from "@/lib/pix";
import { primeiroNome } from "@/lib/cores";
import { Cabecalho, Pagina } from "@/componentes/pecas";
import { FormularioDeAcerto } from "@/componentes/formulario-acerto";
import { TipoDeLancamento } from "@/componentes/tipo-de-lancamento";
import { BlocoPix } from "@/componentes/pix";

export const metadata = { title: "Acertar" };

export default async function Acertar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ de?: string; para?: string; valor?: string; data?: string; nota?: string; novo?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  const { eu, grupo, c, conta } = await abrirGrupo(id);

  // Sem nada no endereço: sugere o que eu devo (ou o primeiro que me deve).
  // Só o que dá para registrar aqui: os dois precisam estar neste grupo.
  const daqui = conta.transferencias.filter((t) => conta.par(t.deId, t.paraId)?.grupoId === id);
  const minha = q.novo ? undefined : daqui.find((t) => t.deId === eu.id) ?? daqui.find((t) => t.paraId === eu.id);
  const de = q.de ?? minha?.deId ?? (q.novo ? "" : eu.id);
  const para = q.para ?? minha?.paraId ?? "";
  const centavos = Number(q.valor) > 0 ? Math.round(Number(q.valor)) : q.de || q.para ? undefined : minha?.valor;
  const recebedor = conta.membros.find((m) => m.id === para);
  const emReais = grupo.moedaBase === "BRL";

  return (
    <Pagina>
      {q.novo ? <TipoDeLancamento grupoId={id} ativo="pagamento" /> : <Cabecalho titulo="Acertar" voltar={`/g/${id}`} />}
      {recebedor?.pix && de === eu.id && (
        <div className="mb-4">
          <BlocoPix
            nome={primeiroNome(recebedor.nome)}
            chave={recebedor.pix}
            codigo={codigoPix({ chave: recebedor.pix, nome: recebedor.nome, centavos: emReais ? centavos : undefined, descricao: grupo.nome })}
            valor={centavos ? formatar(centavos, grupo.moedaBase) : ""}
          />
          <p className="mt-2 px-1 text-[13px] text-fosco">Depois de pagar, registre aqui embaixo.</p>
        </div>
      )}
      {recebedor && !recebedor.pix && de === eu.id && (
        <p className="mb-4 px-1 text-[14px] text-fosco">{primeiroNome(recebedor.nome)} ainda não cadastrou a chave Pix na Conta.</p>
      )}
      <div className="cartao p-5">
        <FormularioDeAcerto
          grupoId={id}
          membros={c.membros.filter((m) => !m.saiu || m.id === de || m.id === para)}
          de={de}
          para={para}
          valor={centavos ? (centavos / 100).toFixed(2).replace(".", ",") : ""}
          moedaBase={grupo.moedaBase}
          saldos={Object.fromEntries(conta.saldos.map((s) => [s.membroId, s.liquido]))}
          cambios={(grupo.cambios as Record<string, number>) ?? {}}
          hoje={q.data && ehData(q.data) ? q.data : hoje()}
          dataFixa={Boolean(q.data && ehData(q.data))}
          nota={q.nota?.slice(0, 300) ?? ""}
          euId={eu.id}
        />
      </div>
    </Pagina>
  );
}
