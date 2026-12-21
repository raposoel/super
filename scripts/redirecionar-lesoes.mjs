// Invencivel BR: faz o sistema usar a tabela "Lesões Críticas" em português.
// O sistema Invincible chama a tabela original por este UUID (dano que gera lesão e façanha Acerto Mortal).
const ORIGINAL = "Compendium.invincible.rolltables.RollTable.lRIHdMV6UBdDaeae";
const PTBR = "Compendium.invencivel-br.tabelas.RollTable.lRIHdMV6UBdDaeae";

function envolver(base) {
  if (typeof base !== "function" || base.__invencivelBR) return base;
  const novo = function (uuid, ...resto) {
    return base.call(this, uuid === ORIGINAL ? PTBR : uuid, ...resto);
  };
  novo.__invencivelBR = true;
  return novo;
}

Hooks.once("init", () => {
  let aplicado = [];
  try {
    const g = envolver(globalThis.fromUuid);
    if (g !== globalThis.fromUuid) {
      Object.defineProperty(globalThis, "fromUuid", { value: g, writable: true, configurable: true });
      aplicado.push("globalThis.fromUuid");
    }
  } catch (e) {
    console.warn("Invencivel BR | não foi possível substituir globalThis.fromUuid", e);
  }
  try {
    const u = foundry?.utils;
    if (u && typeof u.fromUuid === "function") {
      const g = envolver(u.fromUuid);
      if (g !== u.fromUuid) {
        Object.defineProperty(u, "fromUuid", { value: g, writable: true, configurable: true });
        aplicado.push("foundry.utils.fromUuid");
      }
    }
  } catch (e) {
    console.debug("Invencivel BR | foundry.utils.fromUuid não pode ser substituída (esperado no Foundry 14); o sistema usa a função global, que foi substituída.", e);
  }
  console.info(`Invencivel BR | redirecionamento da tabela de lesões críticas: ${aplicado.join(", ") || "NÃO APLICADO"}`);
});
