// Compila os arquivos-fonte (src/packs/<nome>) em packs LevelDB (packs/<nome>).
// Uso (na pasta do módulo):  npm install @foundryvtt/foundryvtt-cli   e depois   node tools/compilar.mjs [pack1 pack2 ...]
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import { readdirSync, rmSync } from "node:fs";
const alvos = process.argv.slice(2);
const todos = readdirSync("src/packs", { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
for (const nome of (alvos.length ? alvos : todos)) {
  rmSync(`packs/${nome}`, { recursive: true, force: true });
  await compilePack(`src/packs/${nome}`, `packs/${nome}`, { yaml: false, recursive: true });
  console.log("compilado:", nome);
}
