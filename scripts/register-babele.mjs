// Registra as traduções de compêndios (pt-BR) no módulo Babele.
Hooks.once("babele.init", (babele) => {
  babele.register({
    module: "invencivel-br",
    lang: "pt-BR",
    dir: "babele/pt-BR"
  });
});
