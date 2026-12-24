"use server";

import { redirect } from "next/navigation";
import { bd } from "@/lib/bd";
import { novoId } from "@/lib/ids";
import { guardarSenha, senhaConfere, senhaFraca } from "@/lib/senha";
import { abrirSessao, destinoSeguro, pessoaAtual } from "@/lib/auth";
import { valoresDigitados, type ComValores } from "@/lib/formulario";
import { corDoMembro, primeiroNome } from "@/lib/cores";
import { registrar } from "@/lib/atividade";
import { avisarPessoas } from "@/lib/avisos";
import { trocaValida, usarTroca } from "@/lib/troca-de-senha";

/**
 * As ações de quem ainda não entrou: entrar, criar conta, aceitar convite.
 * O convite é a única chave que abre um grupo para alguém de fora — nenhuma
 * ação daqui recebe o id de um grupo vindo do formulário.
 */

const texto = (d: FormData, campo: string) => String(d.get(campo) ?? "").trim();
const normalizarEmail = (e: string) => e.trim().toLowerCase();
const pareceEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export async function entrar(_: ComValores, dados: FormData): Promise<ComValores> {
  const email = normalizarEmail(texto(dados, "email"));
  const pessoa = await bd.pessoa.findUnique({ where: { email } });
  if (pessoa && !pessoa.senha && pessoa.googleId) {
    return { erro: "Essa conta entra pelo Google — use o botão “Entrar com o Google”.", valores: valoresDigitados(dados) };
  }
  // A mesma mensagem para e-mail desconhecido e senha errada: não se entrega
  // quem tem conta aqui.
  if (!pessoa || !(await senhaConfere(texto(dados, "senha"), pessoa.senha))) {
    return { erro: "E-mail ou senha não conferem.", valores: valoresDigitados(dados) };
  }
  await abrirSessao(pessoa.id);
  redirect(destinoSeguro(texto(dados, "volta")));
}

async function novaPessoa(dados: FormData): Promise<{ erro: string } | { id: string; nome: string }> {
  const nome = texto(dados, "nome").replace(/\s+/g, " ").slice(0, 80);
  const email = normalizarEmail(texto(dados, "email"));
  const senha = texto(dados, "senha");
  if (nome.length < 2) return { erro: "Escreva o seu nome." };
  if (!pareceEmail(email)) return { erro: "Escreva um e-mail válido — é com ele que você entra." };
  const fraca = senhaFraca(senha);
  if (fraca) return { erro: fraca };
  if (await bd.pessoa.findUnique({ where: { email } })) {
    return { erro: "Já existe uma conta com esse e-mail. Entre com ela." };
  }
  const id = novoId();
  await bd.pessoa.create({ data: { id, nome, email, senha: await guardarSenha(senha) } });
  return { id, nome };
}

export async function criarConta(_: ComValores, dados: FormData): Promise<ComValores> {
  const r = await novaPessoa(dados);
  if ("erro" in r) return { erro: r.erro, valores: valoresDigitados(dados) };
  await abrirSessao(r.id);
  redirect(destinoSeguro(texto(dados, "volta")));
}

/**
 * Entrar num grupo pelo convite. Logado ou criando a conta agora; e, nos
 * dois casos, podendo escolher "eu sou o Fulano" entre os membros sem conta —
 * herdando o que já foi lançado no nome dele.
 */
export async function aceitarConvite(_: ComValores, dados: FormData): Promise<ComValores> {
  const recusar = (erro: string) => ({ erro, valores: valoresDigitados(dados) });
  const grupo = await bd.grupo.findUnique({ where: { convite: texto(dados, "convite") } });
  if (!grupo) return recusar("Esse convite não vale mais. Peça um link novo a quem te convidou.");

  let pessoa = await pessoaAtual();
  if (!pessoa) {
    const r = await novaPessoa(dados);
    if ("erro" in r) return recusar(r.erro);
    await abrirSessao(r.id);
    pessoa = { id: r.id, nome: r.nome, email: "", foto: "", pix: "", temSenha: true, temGoogle: false, atividadeVistaEm: null };
  }

  const jaSou = await bd.membro.findFirst({ where: { grupoId: grupo.id, pessoaId: pessoa.id } });
  if (jaSou) {
    if (jaSou.saiuEm) await bd.membro.update({ where: { id: jaSou.id }, data: { saiuEm: null } });
    redirect(`/g/${grupo.id}`);
  }

  let membroId: string | null = null;
  const souQuem = texto(dados, "membro");
  if (souQuem && souQuem !== "novo") {
    // Só um membro deste grupo, e só um que ainda não tenha dono.
    const livre = await bd.membro.updateMany({
      where: { id: souQuem, grupoId: grupo.id, pessoaId: null },
      data: { pessoaId: pessoa.id, saiuEm: null },
    });
    if (livre.count === 1) membroId = souQuem;
  }
  if (!membroId) {
    membroId = novoId();
    const quantos = await bd.membro.count({ where: { grupoId: grupo.id } });
    await bd.membro.create({ data: { id: membroId, grupoId: grupo.id, nome: pessoa.nome, pessoaId: pessoa.id, cor: corDoMembro(quantos) } });
  }
  await registrar({
    grupoId: grupo.id,
    autorId: membroId,
    tipo: "entrou",
    texto: `${primeiroNome(pessoa.nome)} entrou no grupo`,
    envolvidos: [membroId],
    avisar: "todos",
    aviso: { titulo: `👋 ${grupo.nome}`, url: `/g/${grupo.id}`, corpo: `${primeiroNome(pessoa.nome)} entrou no grupo.` },
  });
  redirect(`/g/${grupo.id}`);
}

/**
 * "Esqueci a senha": avisa no celular quem administra um grupo da pessoa,
 * para gerar o link. A resposta é sempre a mesma, exista o e-mail ou não —
 * a tela não serve para descobrir quem tem conta aqui.
 */
export async function pedirNovaSenha(_: ComValores, dados: FormData): Promise<ComValores> {
  const email = normalizarEmail(texto(dados, "email"));
  if (!pareceEmail(email)) return { erro: "Escreva o e-mail da sua conta.", valores: { email } };
  const pessoa = await bd.pessoa.findUnique({ where: { email } });
  const recente = pessoa?.senhaPedidaEm && Date.now() - pessoa.senhaPedidaEm.getTime() < 10 * 60_000;
  if (pessoa && !recente) {
    await bd.pessoa.update({ where: { id: pessoa.id }, data: { senhaPedidaEm: new Date() } });
    const meus = await bd.membro.findMany({ where: { pessoaId: pessoa.id, saiuEm: null }, select: { id: true, grupoId: true } });
    const admins = await bd.membro.findMany({
      where: { grupoId: { in: meus.map((m) => m.grupoId) }, admin: true, saiuEm: null, pessoaId: { not: null, notIn: [pessoa.id] } },
      select: { pessoaId: true, grupoId: true },
    });
    const porAdmin = new Map<string, string>();
    for (const a of admins) if (!porAdmin.has(a.pessoaId!)) porAdmin.set(a.pessoaId!, a.grupoId);
    await Promise.allSettled(
      [...porAdmin.entries()].map(([adminId, grupoId]) =>
        avisarPessoas([adminId], {
          titulo: "🔑 Pedido de nova senha",
          corpo: `${primeiroNome(pessoa.nome)} esqueceu a senha. Toque para gerar o link e mandar pelo WhatsApp.`,
          url: `/g/${grupoId}/ajustes#pessoas`,
        }),
      ),
    );
  }
  return { valores: { ok: "1", email } };
}

/** Criar a senha nova pelo link. Entra direto depois. */
export async function definirNovaSenha(_: ComValores, dados: FormData): Promise<ComValores> {
  const troca = await trocaValida(texto(dados, "token"));
  if (!troca) return { erro: "Esse link não vale mais. Peça um novo a quem administra o seu grupo." };
  const senha = texto(dados, "senha");
  const fraca = senhaFraca(senha);
  if (fraca) return { erro: fraca };
  if (senha !== texto(dados, "repetida")) return { erro: "As duas senhas não estão iguais." };
  if (!(await usarTroca(troca.id))) return { erro: "Esse link acabou de ser usado. Peça um novo." };
  await bd.pessoa.update({ where: { id: troca.pessoaId }, data: { senha: await guardarSenha(senha), senhaPedidaEm: null } });
  await abrirSessao(troca.pessoaId);
  redirect("/?senha=nova");
}
