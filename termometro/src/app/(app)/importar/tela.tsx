"use client";

import { useState } from "react";
import { Aviso, Botao } from "@/componentes/pecas";
import { useEstado } from "@/componentes/usar-loja";
import { MESES_CURTOS, hoje } from "@/lib/datas";
import { comCifrao, emReais } from "@/lib/dinheiro";
import { guardarSaldoInicial, lancamentosVivos, loja } from "@/lib/loja";
import {
  abasDeAno,
  lerPlanilha,
  type ResultadoImportacao,
} from "@/lib/planilha";
import { lerBackup, type BackupLido } from "@/lib/backup";

/**
 * Trazer a planilha para dentro do app.
 *
 * O arquivo é lido aqui mesmo, no aparelho: ele não sobe para servidor nenhum
 * antes de virar dado seu. Depois de conferido, o que vai para o banco são os
 * lançamentos — nunca o arquivo.
 */
export function TelaDeImportacao() {
  const estado = useEstado();
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [lido, setLido] = useState<ResultadoImportacao | null>(null);
  const [abas, setAbas] = useState<string[]>([]);
  const [arquivo, setArquivo] = useState<ArrayBuffer | null>(null);
  const [nomeDoArquivo, setNomeDoArquivo] = useState<string | null>(null);
  const [substituir, setSubstituir] = useState(true);
  const [pronto, setPronto] = useState<string | null>(null);
  const [backup, setBackup] = useState<BackupLido | null>(null);

  const jaExistentes = lido
    ? lancamentosVivos(estado).filter((l) =>
        l.data.startsWith(String(lido.ano)),
      )
    : [];

  async function abrirArquivo(entrada: File) {
    setLendo(true);
    setErro(null);
    setBackup(null);
    try {
      setNomeDoArquivo(entrada.name);

      // O backup do próprio app (Ajustes → Backup JSON) volta por aqui também.
      if (entrada.name.toLowerCase().endsWith(".json")) {
        const lidoDoBackup = lerBackup(await entrada.text());
        if ("erro" in lidoDoBackup) {
          setErro(lidoDoBackup.erro);
        } else {
          setBackup(lidoDoBackup);
          setLido(null);
          setArquivo(null);
          setPronto(null);
        }
        return;
      }

      const bytes = await entrada.arrayBuffer();
      // O SheetJS só é baixado quando alguém importa de verdade — são umas
      // centenas de kB que não fazem falta no dia a dia do app.
      const XLSX = await import("xlsx");
      const pasta = XLSX.read(bytes, { type: "array", cellFormula: true });
      setArquivo(bytes);
      setAbas(abasDeAno(pasta));
      setLido(lerPlanilha(pasta, { hoje: hoje() }));
      setPronto(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      setLido(null);
    } finally {
      setLendo(false);
    }
  }

  async function trocarDeAba(aba: string) {
    if (!arquivo) return;
    setLendo(true);
    try {
      const XLSX = await import("xlsx");
      const pasta = XLSX.read(arquivo, { type: "array", cellFormula: true });
      setLido(lerPlanilha(pasta, { aba, hoje: hoje() }));
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setLendo(false);
    }
  }

  function restaurarBackup() {
    if (!backup) return;
    // Sem o carimbo antigo: `salvarVariosLancamentos` carimba agora(), e é
    // esse carimbo novo que faz a linha restaurada GANHAR no servidor da
    // versão apagada/editada que está lá. Com o carimbo do backup, o servidor
    // ignorava tudo em silêncio e o aparelho jurava "Tudo sincronizado".
    loja.salvarVariosLancamentos(
      backup.lancamentos.map(({ atualizadoEm: _, ...l }) => l),
    );
    // Um fixo que estava apagado no backup continua apagado: `salvarFixo` o
    // reviveria, e a próxima previsão escreveria treze meses dele.
    for (const f of backup.fixos) if (!f.apagadoEm) loja.salvarFixo(f);
    for (const a of backup.ajustes) loja.definirAjuste(a.chave, a.valor);
    setPronto(
      `Backup restaurado: ${backup.lancamentos.length} lançamentos, ${backup.fixos.length} fixos ` +
        `e ${backup.ajustes.length} ajustes. Tudo já está subindo para o servidor.` +
        (backup.ignoradas > 0
          ? ` ${backup.ignoradas} linha(s) quebradas foram ignoradas.`
          : ""),
    );
    setBackup(null);
  }

  function confirmar() {
    if (!lido) return;
    if (substituir) {
      for (const l of jaExistentes) loja.apagarLancamento(l.id);
    }
    loja.salvarVariosLancamentos(lido.lancamentos);
    guardarSaldoInicial(lido.ano, lido.saldoInicialCents);
    setPronto(
      `Pronto: ${lido.lancamentos.length} lançamentos de ${lido.ano} entraram. ` +
        "Eles já estão indo para o servidor, e vão aparecer nos seus outros aparelhos.",
    );
    setLido(null);
    setArquivo(null);
  }

  return (
    <div>
      <h1 className="text-[1.375rem] font-semibold tracking-tight">
        Importar planilha
      </h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-grafite">
        Escolha a planilha do Termômetro (.xlsx) — o app lê a aba do ano, separa
        cada valor em um lançamento e traz junto os comentários das células — ou
        um backup baixado em Ajustes (.json), que volta inteiro.
      </p>

      {/* O botão nativo de arquivo escreve "Choose File" em inglês em boa parte
          dos navegadores. Aqui ele fica escondido atrás de um rótulo que diz, em
          português, o que vai acontecer. */}
      <label className="mt-4 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-folha border border-tinta bg-tinta px-4 py-2.5 text-[1.0625rem] text-papel">
        Escolher a planilha ou o backup
        <input
          type="file"
          accept=".xlsx,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Zerar o campo deixa o MESMO arquivo ser escolhido de novo: sem
            // isso o navegador não dispara nada na segunda escolha, e a tela
            // fica muda.
            e.target.value = "";
            if (f) void abrirArquivo(f);
          }}
          className="sr-only"
        />
      </label>
      {nomeDoArquivo && (
        <p className="mt-2 text-[0.8125rem] text-fosco">
          Arquivo escolhido: {nomeDoArquivo}
        </p>
      )}

      {lendo && (
        <p className="mt-3 text-[0.9375rem] text-grafite">Lendo a planilha…</p>
      )}

      {erro && (
        <div className="mt-4">
          <Aviso tom="atencao">{erro}</Aviso>
        </div>
      )}

      {backup && (
        <section className="mt-5 rounded-cartao bg-cartao px-4 py-4 shadow-cartao">
          <h2 className="text-[1.0625rem] font-semibold">
            O que tem neste backup
          </h2>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-grafite">
            {backup.lancamentos.length} lançamentos, {backup.fixos.length} fixos
            e {backup.ajustes.length} ajustes
            {backup.ignoradas > 0
              ? ` (${backup.ignoradas} linhas quebradas serão ignoradas)`
              : ""}
            . Restaurar escreve por cima do que houver com o mesmo registro; o
            que só existe aqui no aparelho continua intocado.
          </p>
          <div className="mt-3 flex gap-2">
            <Botao tipo="primario" onClick={restaurarBackup}>
              Restaurar backup
            </Botao>
            <Botao onClick={() => setBackup(null)}>Cancelar</Botao>
          </div>
        </section>
      )}

      {pronto && (
        <div className="mt-4">
          <Aviso>{pronto}</Aviso>
        </div>
      )}

      {lido && (
        <section className="mt-5">
          {abas.length > 1 && (
            <label className="mb-3 block text-[0.9375rem] text-grafite">
              Qual ano
              <select
                value={lido.aba}
                onChange={(e) => void trocarDeAba(e.target.value)}
                className="ml-2 rounded-folha border border-regua bg-cartao px-3 py-2"
              >
                {abas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          )}

          <h2 className="text-[1.0625rem] font-semibold tracking-tight">
            Confira antes de trazer
          </h2>
          <div className="mt-2 rounded-folha bg-cartao shadow-baixa p-4">
            <p className="text-[0.9375rem]">
              <strong>{lido.lancamentos.length}</strong> lançamentos da aba{" "}
              <strong>{lido.aba}</strong>, começando com{" "}
              <span className="tabular">
                {comCifrao(lido.saldoInicialCents)}
              </span>{" "}
              de saldo.
            </p>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse whitespace-nowrap text-[0.9375rem]">
                <thead>
                  <tr className="border-b border-regua text-[0.8125rem] text-fosco">
                    <th scope="col" className="py-2 text-left font-normal">
                      Mês
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Entradas
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Saídas
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Diário
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lido.resumoPorMes.map((m) => (
                    <tr
                      key={m.mes}
                      className="border-b border-linha last:border-b-0"
                    >
                      <th scope="row" className="py-1.5 text-left font-normal">
                        {MESES_CURTOS[m.mes - 1]}
                      </th>
                      <td className="py-1.5 text-right tabular text-entrada">
                        {emReais(m.entradasCents)}
                      </td>
                      <td className="py-1.5 text-right tabular text-saida">
                        {emReais(m.saidasCents)}
                      </td>
                      <td className="py-1.5 text-right tabular text-grafite">
                        {emReais(m.diarioCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[0.8125rem] text-fosco">
              Valores em reais.
            </p>
          </div>

          {lido.avisos.length > 0 && (
            <div className="mt-3">
              <Aviso tom="atencao">
                <span className="mb-1 block font-medium text-tinta">
                  O que eu ajustei:
                </span>
                <span className="block">
                  {[...new Set(lido.avisos)].map((a) => (
                    <span key={a} className="block">
                      • {a}
                    </span>
                  ))}
                </span>
              </Aviso>
            </div>
          )}

          {jaExistentes.length > 0 && (
            <label className="mt-3 flex items-start gap-3 rounded-folha border border-atencao/40 p-3">
              <input
                type="checkbox"
                checked={substituir}
                onChange={(e) => setSubstituir(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--saldo)]"
              />
              <span>
                <span className="block text-[1.0625rem]">
                  Apagar os {jaExistentes.length} lançamentos que já existem em{" "}
                  {lido.ano}
                </span>
                <span className="block text-[0.8125rem] leading-snug text-fosco">
                  Sem isso, a planilha entra por cima do que já está lá e tudo
                  conta duas vezes.
                </span>
              </span>
            </label>
          )}

          <Botao tipo="primario" onClick={confirmar} className="mt-4 w-full">
            Trazer para o app
          </Botao>
        </section>
      )}
    </div>
  );
}
