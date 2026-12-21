// Invencivel BR: traduz os textos que o sistema Invincible escreve direto no código (fora do arquivo de idioma).
// 1) Notificações do Foundry (ui.notifications): tradução por texto exato; chaves de idioma cruas são localizadas.
// 2) Textos na tela (janelas, fichas, menus, chat): troca por texto exato, com um dicionário fácil de ampliar.
// Pode ser desligado em Configurações > Configurar Configurações > Invencivel BR.

const MODULO = "invencivel-br";

// ---------- Dicionários (edite aqui para ajustar ou ampliar) ----------
export const MENSAGENS = new Map(Object.entries({
  "You don't have enough resolve to use this.": "Você não tem Determinação suficiente para usar isso.",
  "You can't execute this kind of automation": "Você não pode executar este tipo de automação.",
  "You need to have an attribute selected for the automation.": "Você precisa ter um atributo selecionado para a automação.",
  "Single item used and deleted from the sheet.": "Item de uso único usado e removido da ficha.",
  "You are not a GM!": "Você não é o Mestre!",
  "Challenge does not accept any kind of item": "O Desafio não aceita nenhum tipo de item.",
  "You can't add boosts/limits directly to the actor. Open a Power and drop the boost/limit on the item sheet.": "Você não pode adicionar melhorias/limites direto ao ator. Abra um poder e solte a melhoria/limite na ficha do item.",
  "Vehicle only accepts Vehicle Weapons.": "O veículo só aceita armas de veículo.",
  "You can only create macro buttons for owned Items": "Você só pode criar botões de macro para itens que pertencem a uma ficha."
}));
export const PADROES_MENSAGEM = [
  [/^Migrating your data to version (.+)\. Please, wait until it finishes\.$/, "Migrando seus dados para a versão $1. Aguarde até terminar."],
  [/^Data migrated to version (.+)\.$/, "Dados migrados para a versão $1."],
  [/^Could not find item (.+)\. You may need to delete and recreate this macro\.$/, "Não foi possível encontrar o item $1. Talvez seja preciso excluir e recriar esta macro."]
];
export const TEXTOS = new Map(Object.entries({
  "Apply": "Aplicar", "Edit": "Editar", "Delete": "Excluir", "Save": "Salvar",
  "Select the attribute": "Selecione o atributo", "Power Boost": "Melhoria de Poder", "Invincible": "Invencível",
  "Condition": "Condição", "Name": "Nome", "Create item": "Criar item", "Extra Configuration": "Configuração Extra",
  "Duplicate": "Duplicar", "(dynamic)": "(dinâmico)", "No change": "Sem alteração", "Change to False": "Mudar para Falso", "Change to True": "Mudar para Verdadeiro", "Duplicate Automation": "Duplicar Automação", "Duplicar Automation": "Duplicar Automação",
  "Novo Automation": "Nova Automação", "Excluir Automation": "Excluir Automação"
}));
export const PADROES_TEXTO = [
  [/^Extra Configuration$/, "Configuração Extra"],
  [/^Invincilble:\s*/, "Invencível: "],
  [/^(.*?)Novo Automation$/, "$1Nova Automação"],
  [/^(.*?)Excluir Automation$/, "$1Excluir Automação"],
  [/^(.*?)Duplicar Automation$/, "$1Duplicar Automação"],
  [/^(.*?)Duplicate Automation$/, "$1Duplicar Automação"]
];
// Nomes de atributo que o sistema usa como rótulo de botão (chave crua em inglês)
const ATRIBUTOS_NOMES = { fighting: "Luta", agility: "Agilidade", strength: "Força", reason: "Intelecto", intuition: "Intuição", presence: "Presença" };
const TEXTOS_MIN = new Map([...TEXTOS].map(([k, v]) => [k.toLowerCase(), v]));
for (const [k, v] of Object.entries(ATRIBUTOS_NOMES)) TEXTOS_MIN.set(k, v);
const ATRIBUTOS = ["placeholder", "title", "data-tooltip", "aria-label"];
const IGNORAR = "[contenteditable], textarea, input, code, pre, .editor-content, .prose-mirror, .journal-page-content, .cm-editor";

// ---------- Mensagens ----------
export function traduzirMensagem(msg, i18n = globalThis.game?.i18n) {
  if (typeof msg !== "string") return msg;
  if (/^INVINCIBLE\.[A-Za-z0-9_.]+$/.test(msg) && i18n?.has?.(msg)) return i18n.localize(msg);
  if (MENSAGENS.has(msg)) return MENSAGENS.get(msg);
  for (const [re, sub] of PADROES_MENSAGEM) if (re.test(msg)) return msg.replace(re, sub);
  return msg;
}

function instalarNotificacoes() {
  const Classe = foundry?.applications?.ui?.Notifications;
  const proto = Classe?.prototype ?? (globalThis.ui?.notifications ? Object.getPrototypeOf(ui.notifications) : null);
  if (!proto || typeof proto.notify !== "function") { console.warn("Invencivel BR | não achei ui.notifications; notificações NÃO traduzidas."); return false; }
  if (proto.notify.__invencivelBR) return true;
  const original = proto.notify;
  const novo = function (message, ...resto) { return original.call(this, traduzirMensagem(message), ...resto); };
  novo.__invencivelBR = true;
  proto.notify = novo;
  return true;
}

// ---------- Tela ----------
export function traduzirTexto(valor) {
  if (typeof valor !== "string") return valor;
  const aparado = valor.trim();
  if (!aparado) return valor;
  const direto = TEXTOS.get(aparado) ?? TEXTOS_MIN.get(aparado.toLowerCase());
  if (direto !== undefined) return valor.replace(aparado, direto);
  for (const [re, sub] of PADROES_TEXTO) if (re.test(aparado)) return valor.replace(aparado, aparado.replace(re, sub));
  return valor;
}

// Une rótulos quebrados por <br> (ex.: "Extra<br> Configuration") antes de traduzir
function juntarRotulos(raiz) {
  if (raiz.nodeType !== 1) return;
  // SÓ elementos-folha: filhos apenas <br> + texto curto. Nunca a raiz nem contêineres (isso apagaria a ficha).
  for (const el of raiz.querySelectorAll("label, span, legend")) {
    const filhos = [...el.children];
    if (!filhos.length || !filhos.every((c) => c.tagName === "BR")) continue;
    const t = el.textContent.replace(/\s+/g, " ").trim();
    if (!t || t.length > 80) continue;
    const nova = TEXTOS.get(t);
    if (nova !== undefined && nova !== t && !el.closest(IGNORAR)) el.textContent = nova;
  }
}

export function traduzirArvore(raiz) {
  if (!raiz) return;
  try { juntarRotulos(raiz); } catch { /* silencioso */ }
  const doc = raiz.ownerDocument ?? document;
  const NF = doc.defaultView?.NodeFilter ?? globalThis.NodeFilter;
  if (raiz.nodeType === 3) { const t = traduzirTexto(raiz.nodeValue); if (t !== raiz.nodeValue && !raiz.parentElement?.closest?.(IGNORAR)) raiz.nodeValue = t; return; }
  if (raiz.nodeType !== 1) return;
  const walker = doc.createTreeWalker(raiz, NF.SHOW_TEXT);
  const nos = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nos.push(n);
  for (const n of nos) {
    const t = traduzirTexto(n.nodeValue);
    if (t !== n.nodeValue && !n.parentElement?.closest?.(IGNORAR)) n.nodeValue = t;
  }
  const els = [raiz, ...raiz.querySelectorAll("*")];
  for (const el of els) for (const attr of ATRIBUTOS) {
    if (!el.hasAttribute?.(attr)) continue;
    const v = el.getAttribute(attr); const t = traduzirTexto(v);
    if (t !== v) el.setAttribute(attr, t);
  }
}

// A tradução da tela roda SÓ nos ganchos de "janela já renderizada" (depois do Foundry terminar de montar a ficha).
// Não existe observador global do documento: nada é alterado durante a montagem de uma janela.
let falhas = 0;
function traduzirJanela(app, el) {
  if (falhas >= 5) return;
  try { traduzirArvore(el ?? app?.element); }
  catch (e) {
    falhas++;
    console.warn("Invencivel BR | falha ao traduzir uma janela", app?.constructor?.name, e);
    if (falhas >= 5) console.error("Invencivel BR | tradução de janelas DESLIGADA após falhas repetidas.");
  }
}
function iniciarGanchos() {
  Hooks.on("renderApplicationV2", (app, el) => traduzirJanela(app, el));
  Hooks.on("renderApplication", (app, html) => traduzirJanela(app, html?.[0] ?? html));
  Hooks.on("renderChatMessageHTML", (msg, el) => traduzirJanela(msg, el));
}

// ---------- Inicialização ----------
// nivel: "completo" (mensagens + janelas) | "mensagens" (só avisos) | "desligado"
function nivel() { try { return game.settings.get(MODULO, "traducoesFixasNivel"); } catch { return "completo"; } }

Hooks.once("init", () => {
  game.settings.register(MODULO, "traducoesFixasNivel", {
    name: "Traduzir textos fixos do sistema",
    hint: "Traduz mensagens e rótulos que o sistema Invincible escreve direto no código. Completo = avisos + janelas; Só avisos = não mexe nas janelas; Desligado = nada. Requer recarregar.",
    scope: "world", config: true, type: String, default: "completo", requiresReload: true,
    choices: { completo: "Completo (avisos e janelas)", mensagens: "Só avisos", desligado: "Desligado" }
  });
  if (nivel() !== "desligado") instalarNotificacoes();
});
Hooks.once("ready", () => {
  if (nivel() === "completo") iniciarGanchos();
  console.info("Invencivel BR | traduções fixas: nível " + nivel());
});
