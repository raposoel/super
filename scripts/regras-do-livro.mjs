// Invencivel BR: faz o Foundry seguir regras do livro que o sistema não aplica sozinho.
//  1) Lesões críticas que reduzem o mesmo atributo não se acumulam: vale só a pior.
//  2) Golpe, Emanação e Crescer (Alteração de Tamanho) não se combinam. Ligar Emanação ou Crescer
//     suspende o Golpe; ligar Crescer suspende a Emanação. Ao desligar, o que foi suspenso volta sozinho.
//     Ligar à mão um poder "menor" (ex.: Golpe com Crescer ligado) desliga o maior, sem volta.
//  3) Aflição e Aflição Poderosa não se somam: aplicar uma desliga a outra.
// Pode ser desligado em Configurações > Configurar Configurações > Invencivel BR.
// Diagnóstico no console: game.modules.get("invencivel-br").api.diagnosticoRegras(ator)

const MODULO = "invencivel-br";
const OPCAO = "invencivelBRRegras"; // marca as nossas próprias atualizações, para os hooks não reagirem a elas
const ATRIBUTOS = ["fighting", "agility", "strength", "reason", "intuition", "presence"];
const NAO_E_LESAO = new Set(["Aflição", "Affliction"]); // item do pack de lesões que representa o poder Aflição
const AFLICAO = new Set(["Aflição", "Aflição Poderosa", "Affliction", "Potent Affliction"]);
const NOMES_PANCADARIA = ["Golpe", "Emanação", "Crescer"];
const estado = { piorLesao: false };

// ---------- 1) Só vale a pior lesão ----------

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

function ativo() {
  try { return game.settings.get(MODULO, "regrasDoLivro"); } catch { return true; }
}

function instalarPatchBonus() {
  const feitos = new Set();
  for (const Modelo of Object.values(CONFIG.Actor?.dataModels ?? {})) {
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
        }
        feitos.add(proto);
        break;
      }
      proto = Object.getPrototypeOf(proto);
    }
  }
  estado.piorLesao = feitos.size > 0;
  return estado.piorLesao;
}

// ---------- utilidades ----------

function atorDoEfeito(efeito) {
  const p = efeito?.parent;
  if (p?.documentName === "Actor") return p;
  if (p?.parent?.documentName === "Actor") return p.parent;
  return null;
}

function efeitosDoAtor(a) {
  if (typeof a.allApplicableEffects === "function") return [...a.allApplicableEffects()];
  const lista = [...a.effects];
  for (const item of a.items) for (const e of item.effects) if (e.transfer) lista.push(e);
  return lista;
}

const comeca = (nome, prefixos) => prefixos.some(p => nome === p || nome?.startsWith(p + " "));

// ---------- 2) Golpe / Emanação / Crescer ----------
// Posto: Golpe 0, Emanação 1, Crescer 2. As modificações de um poder (ex.: Emanação Potente) seguem o poder.

function poderDoItem(item) {
  if (!item || item.documentName !== "Item") return null;
  if (item.type === "power") return item;
  const id = item.system?.power;
  if (id && item.parent?.items) return item.parent.items.get(id) ?? null;
  return null;
}

export function postoPancadaria(efeito) {
  const item = efeito?.parent?.documentName === "Item" ? efeito.parent : null;
  if (!item) return null;
  if (/^(Crescer|Grow)\b/.test(efeito.name ?? "")) return 2;
  if (/^(Encolher|Shrink)\b/.test(efeito.name ?? "")) return null;
  const poder = poderDoItem(item);
  if (!poder) return null;
  if (comeca(poder.name, ["Emanação", "Emanation"])) return 1;
  if (comeca(poder.name, ["Golpe", "Strike"])) return 0;
  return null;
}

const suspensoPor = e => e.getFlag?.(MODULO, "suspensoPor") ?? null;
const atualizar = (e, dados) => e.update(dados, { [OPCAO]: true });

function membros(a) {
  return efeitosDoAtor(a).map(e => ({ e, posto: postoPancadaria(e) })).filter(m => m.posto !== null);
}

// Chamado quando o efeito X foi ligado.
export async function aoLigarPancadaria(x, notificar = () => {}) {
  const a = atorDoEfeito(x);
  const r = postoPancadaria(x);
  if (!a || r === null) return;
  const ops = [];
  if (suspensoPor(x)) ops.push(atualizar(x, { [`flags.${MODULO}.-=suspensoPor`]: null }));
  for (const { e, posto } of membros(a)) {
    if (e === x || e.uuid === x.uuid || posto === r) continue;
    if (posto < r) {
      // fica suspenso por X (desligando agora ou passando a esperar X)
      if (!e.disabled || suspensoPor(e)) {
        ops.push(atualizar(e, { disabled: true, [`flags.${MODULO}.suspensoPor`]: x.uuid }));
        if (!e.disabled) notificar(`${e.name} foi suspenso enquanto ${x.name} estiver ligado (regra do livro).`);
      }
    } else if (!e.disabled || suspensoPor(e)) {
      // poder maior: escolher o menor desliga o maior, sem volta
      ops.push(atualizar(e, { disabled: true, [`flags.${MODULO}.-=suspensoPor`]: null }));
      if (!e.disabled) notificar(`${e.name} foi desligado: não se combina com ${x.name} (regra do livro).`);
    }
  }
  await Promise.all(ops);
}

// Chamado quando o efeito X foi desligado ou apagado (uuidX guarda o uuid, que some ao apagar).
export async function aoDesligarPancadaria(a, uuidX, postoX, notificar = () => {}) {
  if (!a) return;
  const todos = membros(a);
  const esperando = todos.filter(m => suspensoPor(m.e) === uuidX);
  if (!esperando.length) return;
  const irmao = todos.find(m => m.e.uuid !== uuidX && m.posto === postoX && !m.e.disabled);
  if (irmao) { // outro efeito do mesmo poder continua ligado: passam a esperar por ele
    await Promise.all(esperando.map(m => atualizar(m.e, { [`flags.${MODULO}.suspensoPor`]: irmao.e.uuid })));
    return;
  }
  const maior = Math.max(...esperando.map(m => m.posto));
  const voltam = esperando.filter(m => m.posto === maior);
  const novoX = voltam[0].e.uuid;
  const ops = [];
  for (const m of esperando) {
    if (m.posto === maior) ops.push(atualizar(m.e, { disabled: false, [`flags.${MODULO}.-=suspensoPor`]: null }));
    else ops.push(atualizar(m.e, { [`flags.${MODULO}.suspensoPor`]: novoX }));
  }
  await Promise.all(ops);
  for (const m of voltam) notificar(`${m.e.name} voltou a valer (regra do livro).`);
}

// ---------- 3) Aflição ----------

export function ehAflicao(efeito) {
  const nomeItem = efeito?.parent?.documentName === "Item" ? efeito.parent.name : null;
  return AFLICAO.has(efeito?.name) || (nomeItem !== null && AFLICAO.has(nomeItem));
}

export async function desligarOutraAflicao(efeito, notificar = () => {}) {
  const a = atorDoEfeito(efeito);
  if (!a || efeito.disabled || !ehAflicao(efeito)) return;
  for (const outro of efeitosDoAtor(a)) {
    if (outro.uuid === efeito.uuid || outro.disabled || !ehAflicao(outro)) continue;
    await atualizar(outro, { disabled: true });
    notificar(`${outro.name} foi desligado: não se soma com ${efeito.name} (regra do livro).`);
  }
}

// ---------- diagnóstico ----------

export function diagnosticoRegras(a) {
  const linhas = [];
  const atores = a ? [a] : (game.actors?.contents ?? []);
  for (const ator of atores) {
    for (const { e, posto } of membros(ator)) {
      linhas.push({ ator: ator.name, efeito: e.name, item: e.parent?.name, regra: NOMES_PANCADARIA[posto],
        ligado: !e.disabled, suspensoPor: suspensoPor(e) ? (fromUuidSync(suspensoPor(e))?.name ?? suspensoPor(e)) : "" });
    }
    for (const e of efeitosDoAtor(ator)) if (ehAflicao(e)) linhas.push({ ator: ator.name, efeito: e.name, item: e.parent?.name, regra: "Aflição", ligado: !e.disabled, suspensoPor: "" });
  }
  const resumo = { ativas: ativo(), piorLesao: estado.piorLesao, efeitos: linhas };
  if (a) console.table(linhas);
  return resumo;
}

// ---------- registro ----------

Hooks.once("init", () => {
  game.settings.register(MODULO, "regrasDoLivro", {
    name: "Aplicar regras do livro automaticamente",
    hint: "Lesões críticas no mesmo atributo: vale só a pior. Golpe, Emanação e Crescer não se combinam: o maior suspende o menor, que volta ao desligar. Aflição e Aflição Poderosa: aplicar uma desliga a outra. Requer recarregar.",
    scope: "world", config: true, type: Boolean, default: true, requiresReload: true
  });
  if (!instalarPatchBonus()) Hooks.once("setup", () => instalarPatchBonus());
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULO);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { diagnosticoRegras });
  if (!ativo()) return console.info("Invencivel BR | regras do livro DESLIGADAS nas configurações.");
  console.info(`Invencivel BR | regras do livro ativas: pior lesão ${estado.piorLesao ? "instalada" : "NÃO instalada (modelo de ator não achado)"}; Golpe/Emanação/Crescer; Aflição.`);
});

const avisar = msg => ui.notifications?.info(msg);
const falhou = e => console.warn("Invencivel BR | regra do livro falhou", e);

function deveTratar(opcoes, userId) {
  return userId === game.user.id && ativo() && !opcoes?.[OPCAO];
}

Hooks.on("createActiveEffect", (efeito, opcoes, userId) => {
  if (!deveTratar(opcoes, userId) || efeito.disabled) return;
  if (postoPancadaria(efeito) !== null) aoLigarPancadaria(efeito, avisar).catch(falhou);
  else if (ehAflicao(efeito)) desligarOutraAflicao(efeito, avisar).catch(falhou);
});

Hooks.on("updateActiveEffect", (efeito, mudancas, opcoes, userId) => {
  if (!deveTratar(opcoes, userId) || !("disabled" in mudancas)) return;
  const posto = postoPancadaria(efeito);
  if (mudancas.disabled === false) {
    if (posto !== null) aoLigarPancadaria(efeito, avisar).catch(falhou);
    else if (ehAflicao(efeito)) desligarOutraAflicao(efeito, avisar).catch(falhou);
  } else if (mudancas.disabled === true && posto !== null) {
    aoDesligarPancadaria(atorDoEfeito(efeito), efeito.uuid, posto, avisar).catch(falhou);
  }
});

// Exclusões: guarda no pre-delete o que estava ligado e trata no delete do MESMO documento (por uuid).
const pendentes = new Map(); // uuid do efeito -> { ator, posto }

function anotar(efeito) {
  if (efeito.disabled) return;
  const posto = postoPancadaria(efeito);
  if (posto !== null) pendentes.set(efeito.uuid, { ator: atorDoEfeito(efeito), posto });
}

Hooks.on("preDeleteActiveEffect", (efeito, opcoes, userId) => {
  if (deveTratar(opcoes, userId)) anotar(efeito);
});

Hooks.on("deleteActiveEffect", (efeito, opcoes, userId) => {
  const p = pendentes.get(efeito.uuid);
  if (!p) return;
  pendentes.delete(efeito.uuid);
  if (deveTratar(opcoes, userId)) aoDesligarPancadaria(p.ator, efeito.uuid, p.posto, avisar).catch(falhou);
});

Hooks.on("preDeleteItem", (item, opcoes, userId) => {
  if (!deveTratar(opcoes, userId) || !item.parent) return;
  for (const e of item.effects) anotar(e);
});

Hooks.on("deleteItem", async (item, opcoes, userId) => {
  const meus = [...item.effects].map(e => e.uuid).filter(u => pendentes.has(u));
  for (const u of meus) {
    const p = pendentes.get(u);
    pendentes.delete(u);
    if (deveTratar(opcoes, userId)) await aoDesligarPancadaria(p.ator, u, p.posto, avisar).catch(falhou);
  }
});

// Item novo que já chega com um efeito de Golpe/Emanação/Crescer ligado (arrastar para a ficha).
Hooks.on("createItem", (item, opcoes, userId) => {
  if (!deveTratar(opcoes, userId) || item.parent?.documentName !== "Actor") return;
  for (const e of item.effects) if (!e.disabled && postoPancadaria(e) !== null) aoChegarLigado(e, avisar).catch(falhou);
});

// Se já há um poder maior ligado, o novo fica suspenso por ele; senão, vale como ligar.
export async function aoChegarLigado(x, notificar = () => {}) {
  const a = atorDoEfeito(x), r = postoPancadaria(x);
  if (!a || r === null) return;
  const maior = membros(a).filter(m => m.e.uuid !== x.uuid && !m.e.disabled && m.posto > r).sort((p, q) => q.posto - p.posto)[0];
  if (!maior) return aoLigarPancadaria(x, notificar);
  await atualizar(x, { disabled: true, [`flags.${MODULO}.suspensoPor`]: maior.e.uuid });
  notificar(`${x.name} foi suspenso enquanto ${maior.e.name} estiver ligado (regra do livro).`);
}
