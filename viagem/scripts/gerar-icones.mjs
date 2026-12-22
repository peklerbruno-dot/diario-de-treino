/**
 * Gera os ícones do Racha a partir de um SVG: uma comanda de bar com a borda picotada.
 * `node scripts/gerar-icones.mjs`.
 * Os PNGs já estão versionados; só rode de novo se mudar o desenho.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// O sharp vem junto com o Next (é o que ele usa para otimizar imagens).
const require = createRequire(new URL("../package.json", import.meta.url));
const sharp = require("sharp");
const publico = fileURLToPath(new URL("../public/", import.meta.url));

const svg = (lado) => Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#1f3a8a"/>
  <path d="M18 12h28v34l-3.5 4-3.5-4-3.5 4-3.5-4-3.5 4-3.5-4-3.5 4-3.5-4z" fill="#fffefa"/>
  <path d="M24 22h16M24 29h16M24 36h9" stroke="#1f3a8a" stroke-width="3" stroke-linecap="round"/>
</svg>`);

for (const [nome, lado] of [["icone-192.png", 192], ["icone-512.png", 512], ["apple-touch-icon.png", 180], ["favicon.png", 64]]) {
  await sharp(svg(lado)).png().toFile(publico + nome);
  console.log("gerado", nome);
}
