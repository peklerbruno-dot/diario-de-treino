import Link from "next/link";
import { redirect } from "next/navigation";
import { bd } from "@/lib/bd";
import { pessoaAtual } from "@/lib/auth";
import { clienteDoGoogle } from "@/lib/configuracao";
import { infoTipo, primeiroNome } from "@/lib/cores";
import { periodo } from "@/lib/datas";
import { Pilha } from "@/componentes/pecas";
import { BotaoGoogle, Porta, Separador } from "@/componentes/porta";
import { FormularioDeConvite } from "./formulario";

export const metadata = { title: "Convite" };

export default async function Convite({ params }: { params: Promise<{ chave: string }> }) {
  const { chave } = await params;
  const grupo = await bd.grupo.findUnique({
    where: { convite: chave },
    include: { membros: { where: { saiuEm: null }, orderBy: { criadoEm: "asc" }, include: { pessoa: { select: { foto: true } } } } },
  });
  if (!grupo) {
    return (
      <Porta titulo="Convite vencido" subtitulo="Esse link não vale mais. Peça um novo a quem te convidou.">
        <Link href="/entrar" className="botao w-full">Entrar</Link>
      </Porta>
    );
  }

  const pessoa = await pessoaAtual();
  if (pessoa && grupo.membros.some((m) => m.pessoaId === pessoa.id)) redirect(`/g/${grupo.id}`);

  const livres = grupo.membros.filter((m) => !m.pessoaId).map((m) => ({ id: m.id, nome: m.nome }));
  const t = infoTipo(grupo.tipo);
  const google = !pessoa && Boolean(await clienteDoGoogle());

  return (
    <Porta
      titulo={grupo.nome}
      subtitulo={
        <span className="flex flex-col items-center gap-2">
          <span>{t.emoji} {t.nome}{grupo.inicio && grupo.fim ? ` · ${periodo(grupo.inicio, grupo.fim)}` : ""}</span>
          <Pilha pessoas={grupo.membros.map((m) => ({ nome: m.nome, cor: m.cor, foto: m.pessoa?.foto ?? "" }))} tamanho={34} max={7} />
          <span className="text-[14px] text-fosco">{grupo.membros.slice(0, 4).map((m) => primeiroNome(m.nome)).join(", ")}{grupo.membros.length > 4 ? "…" : ""} te {grupo.membros.length > 1 ? "chamaram" : "chamou"} para dividir as contas.</span>
        </span>
      }
    >
      {google && livres.length === 0 && (
        <>
          <BotaoGoogle volta={`/convite/${chave}`} texto="Entrar com o Google" />
          <p className="mt-2 text-center text-[13px] text-fosco">Depois de entrar, você volta aqui para confirmar.</p>
          <Separador />
        </>
      )}
      <FormularioDeConvite convite={chave} livres={livres} logado={pessoa ? pessoa.nome : null} google={google && livres.length > 0} />
      {!pessoa && (
        <p className="mt-5 text-center text-[14px] text-fosco">
          Já tem conta?{" "}
          <Link href={`/entrar?volta=${encodeURIComponent(`/convite/${chave}`)}`} className="font-semibold text-realce">Entre primeiro</Link>
        </p>
      )}
    </Porta>
  );
}
