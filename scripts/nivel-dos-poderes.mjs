// Invencivel BR: o sistema descobre o nível de um poder "dinâmico" pelo nome das automações, procurando as palavras
// em inglês basic/major/massive/monstrous. Como os nomes estão em português, aceita também básico/maior/extremo/monstruoso.

const NIVEIS = [
  ["basic", "básico", "basico", "básica", "basica"],
  ["major", "maior"],
  ["massive", "extremo", "extrema"],
  ["monstrous", "monstruoso", "monstruosa"]
];
const CHAVES = ["basic", "major", "massive", "monstrous"];

export function nivelPelasAutomacoes(automacoes) {
  let nivel = -1;
  for (const a of automacoes) {
    if (!a?.showAsSelection) continue;
    const nome = String(a.name ?? "").toLowerCase();
    for (let i = NIVEIS.length - 1; i >= 0; i--) {
      if (NIVEIS[i].some(p => new RegExp(`(^|[^\\p{L}])${p}([^\\p{L}]|$)`, "u").test(nome))) { nivel = Math.max(nivel, i); break; }
    }
  }
  return nivel > -1 ? CHAVES[nivel] : "";
}

Hooks.once("init", () => {
  const Modelo = CONFIG.Item?.dataModels?.power;
  const proto = Modelo?.prototype;
  if (!proto || typeof proto.setPowerLevel !== "function") {
    console.warn("Invencivel BR | modelo de poder do sistema não achado; nível dos poderes em português não aplicado.");
    return;
  }
  const original = proto.setPowerLevel;
  proto.setPowerLevel = function (...args) {
    if (this.level) return original.apply(this, args);
    const nivel = nivelPelasAutomacoes(Object.values(this.automations ?? {}));
    this.powerLevel = game.i18n.localize(`INVINCIBLE.Item.Power.FIELDS.level.${nivel}.label`);
  };
  console.info("Invencivel BR | nível dos poderes: reconhece os nomes em português.");
});
