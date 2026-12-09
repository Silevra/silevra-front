# Sistema visual do Silevra Serviços

O sistema usa grafite neutro, dourado institucional e densidade adequada à operação diária. Os layouts e as regras dos fluxos continuam sob responsabilidade de cada módulo.

## Auditoria

- Manrope era a fonte principal e JetBrains Mono chegava por uma requisição externa. Havia títulos de página de até 52 px e destaques numéricos de até 84 px, com variações entre módulos.
- Minha fila, Documentação, Serviços e ficha do serviço declaravam suas próprias paletas escuras. O restante da aplicação seguia o seletor de tema. O cabeçalho, a navegação e as telas internas podiam exibir temas diferentes na mesma página.
- Controles, tabelas, painéis e popovers repetiam estados, raios e sombras. Relatórios e Clientes ainda usavam gradientes decorativos.
- Lucide já era a biblioteca de ícones. O refinamento padroniza tamanhos e peso dos ícones compartilhados e mantém suas funções na interface.

## Tokens e componentes

| Grupo | Decisão |
| --- | --- |
| Superfícies | O tema escuro usa canvas `#101112`, superfície `#17191B` e elevação `#1F2124`. O modo claro mantém superfícies neutras equivalentes. Hover, pressionamento e seleção têm tokens próprios. |
| Marca e estados | Dourado `#E7BD52` para a ação primária e marcadores. Texto de destaque usa um token distinto para preservar contraste. Sucesso, atenção, erro e informação têm pares de texto e superfície. |
| Tipografia | Geist variável local, sob licença SIL OFL 1.1. Títulos internos de 32 px no desktop e 28 px no celular, seções de 19 px, subtítulos de 15 px, texto de 14 px e metadados de 12–13 px. Valores e métricas usam números tabulares. |
| Geometria | Grade de 4 px, controles de 32/40 px, barra lateral de 208 px e raios de 5, 8, 11 e 15 px conforme o papel do componente. |
| Interação | Foco visível e transições compartilhadas de 150 ms em cor e superfície, com respeito à preferência por movimento reduzido. Sombras concentram-se em camadas elevadas. |

A amostra em português incluiu Manrope, Geist, Inter e IBM Plex Sans. Geist oferece títulos compactos e leitura estável de rótulos e valores em tamanho operacional. Códigos usam a pilha monoespaçada local do sistema. A imagem de acesso fica em uma composição própria, com sobreposição tonal para leitura do texto.

## Manutenção

`src/styles/tokens.json` contém os valores de tema, tipografia, dimensões e movimento. Rode `npm run tokens:generate` depois de editá-lo. `npm run tokens:check` verifica a sincronização de `tokens.css`. A camada `foundation.css` aplica esses tokens aos componentes compartilhados. Os estilos de módulo tratam principalmente da composição.

A auditoria de contraste checou combinações de texto principal, secundário, metadados, marca, estados semânticos, contorno de campos e foco. O menor contraste de texto foi 4,81:1 no claro e 5,66:1 no escuro. O menor contraste de contorno de controles foi 3,13:1 no claro e 3,68:1 no escuro. Essas medições cobrem os pares especificados, com auditoria visual das telas no navegador.

## Referências

- Hierarquia entre conteúdo, navegação e cabeçalhos. [Linear, refinamento visual](https://linear.app/now/behind-the-latest-design-refresh) · [Linear, redesign da interface](https://linear.app/now/how-we-redesigned-the-linear-ui)
- Escala tipográfica e contraste de componentes. [Vercel Geist](https://vercel.com/geist/introduction) · [Tipografia](https://vercel.com/geist/typography)
