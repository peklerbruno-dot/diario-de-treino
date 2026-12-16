/**
 * Um freio para quem tenta adivinhar o código de acesso.
 *
 * Conta as tentativas ERRADAS por origem (o endereço de quem pede) numa janela
 * de tempo; passado o limite, recusa até a janela acabar. Fica na memória do
 * servidor: na Vercel cada instância tem a sua, então é um freio, não um muro —
 * mas transforma "milhares de tentativas por minuto" em "dez a cada quinze
 * minutos por instância", que é o que importa para um código curto.
 */
const JANELA_MS = 15 * 60_000;
const LIMITE = 10;

const erros = new Map<string, { quantos: number; desde: number }>();

/** Ainda pode tentar? */
export function podeTentar(
  origem: string,
  agora: number = Date.now(),
): boolean {
  const e = erros.get(origem);
  if (!e) return true;
  if (agora - e.desde > JANELA_MS) {
    erros.delete(origem);
    return true;
  }
  return e.quantos < LIMITE;
}

/** Uma tentativa errada a mais. */
export function anotarErro(origem: string, agora: number = Date.now()): void {
  const e = erros.get(origem);
  if (!e || agora - e.desde > JANELA_MS) {
    erros.set(origem, { quantos: 1, desde: agora });
    return;
  }
  e.quantos += 1;
  // A memória não cresce sem fim: as janelas vencidas saem de vez em quando.
  if (erros.size > 5000) {
    for (const [k, v] of erros)
      if (agora - v.desde > JANELA_MS) erros.delete(k);
  }
}

/** Uma tentativa certa limpa o histórico daquela origem. */
export function esquecer(origem: string): void {
  erros.delete(origem);
}

/** De onde vem o pedido: o primeiro endereço do x-forwarded-for, como a Vercel manda. */
export function origemDe(cabecalhos: Headers): string {
  return (
    cabecalhos.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    cabecalhos.get("x-real-ip") ||
    "desconhecida"
  );
}

export const _paraTestes = { JANELA_MS, LIMITE, limpar: () => erros.clear() };
