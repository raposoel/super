// Invencivel BR: faz o Foundry seguir três regras do livro que o sistema não aplica sozinho.
//  1) Lesões críticas que reduzem o mesmo atributo não se acumulam: vale só a pior.
//  2) Golpe, Emanação e Alteração de Tamanho não se combinam: ligar um desliga os outros.
//  3) Aflição e Aflição Poderosa não se somam: aplicar uma desliga a outra.
// Pode ser desligado em Configurações > Configurar Configurações > Invencivel BR.

const MODULO = "invencivel-br";
const ATRIBUTOS = ["fighting", "agility", "strength", "reason", "intuition", "presence"];
const GRUPOS = {
  pancadaria: new Set(["Golpe", "Emanação", "Alteração de Tamanho", "Strike", "Emanation", "Size Alteration"]),
  aflicao: new Set(["Aflição", "Aflição Poderosa", "Affliction", "Potent Affliction"])
};
const NAO_E_LESAO = new Set(["Aflição", "Affliction"]); // item do pack de lesões que representa o poder Aflição

export function manterSoAPiorLesao(bonuses, nomesLesoes) {
  if (!bonuses) return bonuses;
  for (const atributo of ATRIBUTOS) {
    const fontes = bonuses[atributo];
    if (!fontes) continue;
    const lesoes = Object.entries(fontes).filter(([nome, valor]) => nomesLesoes.has(nome) && typeof valor === "number");
    if (lesoes.length < 2) continue;
    let pior = lesoes[0];
    for (const l of lesoes) if (l[1] < pior[1]) pior = l;
    for (const [nome] of lesoes) if (nome !== pior[0]) delete fontes[nome];
  }
  return bonuses;
}

export function grupoDoEfeito(efeito) {
  const nomeItem = efeito?.parent?.documentName === "Item" ? efeito.parent.name : null;
  if (nomeItem && GRUPOS.pancadaria.has(nomeItem)) return "pancadaria";
  if (GRUPOS.aflicao.has(efeito?.name) || (nomeItem && GRUPOS.aflicao.has(nomeItem))) return "aflicao";
  return null;
}

function ator(efeito) {
  const p = efeito?.parent;
  if (p?.documentName === "Actor") return p;
  if (p?.parent?.documentName === "Actor") return p.parent;
  return null;
}

function efeitosDoAtor(a) {
  const lista = [...a.effects];
  for (const item of a.items) for (const e of item.effects) if (e.transfer) lista.push(e);
  return lista;
}

export async function desligarConcorrentes(efeito, notificar = () => {}) {
  if (efeito.disabled) return [];
  const grupo = grupoDoEfeito(efeito);
  const a = ator(efeito);
  if (!grupo || !a) return [];
  const desligados = [];
  for (const outro of efeitosDoAtor(a)) {
    if (outro.id === efeito.id && outro.parent === efeito.parent) continue;
    if (outro.disabled || grupoDoEfeito(outro) !== grupo) continue;
    await outro.update({ disabled: true });
    desligados.push(outro);
    notificar(`${outro.name} foi desligado: não se combina com ${efeito.name} (regra do livro).`);
  }
  return desligados;
}

function ativo() {
  try { return game.settings.get(MODULO, "regrasDoLivro"); } catch { return true; }
}

function instalarPatchBonus() {
  const modelos = Object.values(CONFIG.Actor?.dataModels ?? {});
  const feitos = new Set();
  for (const Modelo of modelos) {
    let proto = Modelo?.prototype;
    while (proto) {
      const desc = Object.getOwnPropertyDescriptor(proto, "prepareDerivedData");
      if (desc && typeof desc.value === "function" && String(desc.value).includes("appliedEffects")) {
        if (!feitos.has(proto) && !desc.value.__invencivelBR) {
          const original = desc.value;
          const novo = function (...args) {
            const r = original.apply(this, args);
            try {
              if (ativo() && this.bonuses && this.parent?.items) {
                const nomes = new Set(this.parent.items.filter(i => i.type === "criticalInjury" && !NAO_E_LESAO.has(i.name)).map(i => i.name));
                manterSoAPiorLesao(this.bonuses, nomes);
              }
            } catch (e) { console.warn("Invencivel BR | regra da pior lesão falhou", e); }
            return r;
          };
          novo.__invencivelBR = true;
          Object.defineProperty(proto, "prepareDerivedData", { ...desc, value: novo });
          feitos.add(proto);
          console.info("Invencivel BR | regra 'só vale a pior lesão' instalada em", proto.constructor?.name);
        }
        break;
      }
      proto = Object.getPrototypeOf(proto);
    }
  }
  return feitos.size > 0;
}

Hooks.once("init", () => {
  game.settings.register(MODULO, "regrasDoLivro", {
    name: "Aplicar regras do livro automaticamente",
    hint: "Lesões críticas no mesmo atributo: vale só a pior. Golpe, Emanação e Alteração de Tamanho (e Aflição e Aflição Poderosa): ligar um desliga o outro. Requer recarregar.",
    scope: "world", config: true, type: Boolean, default: true, requiresReload: true
  });
  if (!instalarPatchBonus()) Hooks.once("setup", () => {
    if (!instalarPatchBonus()) console.warn("Invencivel BR | não achei o modelo de ator do sistema; regra da pior lesão NÃO aplicada.");
  });
});

const tratar = (efeito, userId) => {
  if (userId !== game.user.id || !ativo()) return;
  desligarConcorrentes(efeito, msg => ui.notifications?.info(msg)).catch(e => console.warn("Invencivel BR | exclusão de efeitos falhou", e));
};
Hooks.on("createActiveEffect", (efeito, opcoes, userId) => tratar(efeito, userId));
Hooks.on("updateActiveEffect", (efeito, mudancas, opcoes, userId) => { if (mudancas.disabled === false) tratar(efeito, userId); });
