# Invencivel BR (v1.10.0)

Tradução para português do Brasil do sistema **Invincible - Superhero Roleplaying** (`hodpub/invincible`) para Foundry VTT 14,
com a terminologia da edição da Tria Editora. Uso interno da mesa.

## Instalação (módulo completo)

1. Feche o Foundry.
2. **Apague** a pasta antiga `Data/modules/invencivel-br` (se existir) e copie esta pasta inteira no lugar. Não misture versões.
3. Abra o Foundry, ative **Invencivel BR** no mundo e escolha **Configurações > Idioma > Português (Brasil)**.
4. Confira no console (F12) a linha `Invencivel BR | redirecionamento da tabela de lesões críticas: ...`.

Antes de instalar (ou depois de qualquer edição), rode `python tools/verificar.py` (precisa de `pip install plyvel`): ele confere que tudo que o
`module.json` cita existe, que os packs abrem e que os links internos resolvem.

## O que há no módulo

| Parte | Conteúdo |
|---|---|
| `lang/pt-BR.json` | 323 textos da interface do sistema |
| `packs/lesoes-criticas` | 14 itens (13 lesões críticas + Aflição), com efeitos embutidos |
| `packs/tabelas` | Tabela "Lesões Críticas" (1d6) |
| `packs/macros` | Macro "Rolar Lesão Crítica" |
| `packs/efeitos` | 24 efeitos em 21 pastas (Poderes, Talentos, Armas) |
| `packs/fontes-de-poder` | 36 fontes de poder (nome e descrição do livro) |
| `packs/equipamentos` | 46 equipamentos (17 armas, 9 armas de veículo, 3 armaduras, 17 equipamentos gerais), com automações e efeitos embutidos |
| `packs/limites` | 40 limites (uma pasta por poder), com automações |
| `packs/melhorias` | 85 melhorias (uma pasta por poder), com automações e efeitos embutidos |
| `packs/desvantagens` | 15 desvantagens, com automações e efeitos embutidos |
| `packs/talentos` | 57 talentos (inclui as 6 especializações de Instruído), com automações e efeitos embutidos |
| `packs/poderes` | 81 poderes (por nível), com automações, efeitos embutidos e pastas em português |
| `scripts/traducoes-fixas.mjs` | Traduz textos que o sistema escreve direto no código (avisos, botões, "Novo/Excluir Automação", placeholders). Dicionário no topo do arquivo; opção para desligar em Configurações |
| `scripts/redirecionar-lesoes.mjs` | Faz o sistema usar a nossa tabela de lesões críticas (sempre ativo com o módulo ligado) |

O Quickstart e os compêndios do `invincible-core` (poderes, melhorias, limites etc.) ainda não foram feitos.

## Ferramentas (`tools/`)

- `verificar.py`: verificação de integridade (acima).
- `compilar.mjs`: compila `src/packs/<nome>` em `packs/<nome>` (`npm install @foundryvtt/foundryvtt-cli`; `node tools/compilar.mjs [pack...]`).
- `comparar.py`: compara o `en.json` do sistema com o `pt-BR.json` (`--fetch` baixa a versão mais recente do GitHub; `--pendentes` lista chaves novas).

`src/packs/` guarda os arquivos-fonte em JSON. `traducao/` guarda material de apoio (arquivo de poderes feito para o Babele, usado como base futura).

## Decisões e correções em relação ao material original

- Os documentos mantêm os mesmos `_id` do original; os UUIDs apontam para os nossos packs (`Compendium.invencivel-br...`).
- Lesões Esmagado e Empalado: o link "Estabilizando" foi removido; fica o texto do livro ("página 98").
- Aflição: texto do livro (movimento como ação completa e regra das façanhas).
- Efeitos: chave `bonus.intuiton` corrigida para `bonus.intuition` (5 efeitos); Barreira com Armadura 3, 4, 5 e 6 por nível (no original, todos 3).
- "–3 em Ataques de Disparo" (Controlar Clima) e "–2 em Pancadaria e Disparo" (Controlar Escuridão) seguem o livro no nome, mas o efeito reduz
  todos os testes de Agilidade (e o bônus de Pancadaria), como no original.
- Fontes de Poder: nome e texto do livro (inclusive "Corpo tecnorgânico", como está no livro). O número D66 do livro não faz parte do nome; irá na tabela de sorteio. Os itens originais apontavam para uma pasta inexistente; na nossa cópia ficam na raiz do pack.
- Poderes: texto do livro; números corrigidos pelo livro: Telecinese Monstruoso (6 de Dano, alcance 0/5) e Salto Maior (4 zonas sem custo de estresse). Referências "(page <?>)" do livro (não resolvidas na versão beta) foram omitidas.
- Pendências conhecidas ficam em `pendencias.json` (o verificador as reconhece): hoje, o link de Controlar Animal para o futuro pack `livro-basico`.
- O script de regras do livro (pior lesão e efeitos exclusivos) está suspenso: guardado em `traducao/regras-do-livro.mjs`, fora do carregamento, até a versão nova. Pendências em `pendencias.json`.
- Macros: "Item Arremessável - Ataque" (usada pela melhoria Item Arremessável; removida uma linha `debugger;` esquecida) e "Diagnóstico de Tradução" (gera um diário com o que ainda está sem tradução).
- Efeitos: a pasta de Environment Phasing passou a se chamar "Desmaterialização Ambiental" (termo do livro).
- Desvantagens: Obcecado corrigido (Intuição –3 e Intelecto –1, como no livro) e Maus Bocados (Recursos –2, como no livro).
- Lesões críticas: as chaves dos efeitos eram `bonus.system.attributes.<atributo>.value`, que as rolagens do sistema não leem; passaram a `bonus.<atributo>`, como os demais efeitos.
- Nomes de efeitos no formato "–X em Teste de ..." ou "–X em Atributo".

- Equipamentos: custo e restrição pelas tabelas do livro (Equipamento antimotim passou a Restrito, como no livro); Taser virou "Arma de choque" (termo do livro), com a pasta de efeitos renomeada; as automações das armas de veículo agora têm o nome da própria arma (no módulo todas se chamavam "Autocannon"). Os ícones continuam vindo do módulo `invincible-core` (mantenha-o instalado).
