# Apartamento 3D

Simulador 3D editável do apartamento, para testar disposições de móveis.
**Abra `simulador.html` com duplo clique.** Funciona sem internet e sem servidor: o three.js
está embutido no próprio arquivo.

## Onde abrir

- **No PC, sem nada:** baixe `simulador.html` e dê duplo clique. Funciona sem internet.
- **Como site:** com esta pasta no GitHub Pages do repositório (branch `main`), o endereço é
  `https://peklerbruno-dot.github.io/diario-de-treino/apartamento/`.
- **Como app:** aberto pelo site, o Chrome ou o Edge mostram **Instalar** na barra de endereço
  (no iPhone: Compartilhar → Adicionar à Tela de Início). Abre em janela própria, com ícone, e
  funciona sem internet depois da primeira visita (`sw.js` guarda a última versão).
- Os layouts ficam salvos em cada navegador; para levar de um para outro, use
  **Arquivo → Exportar/Importar**.

No teclado: `1` `2` `3` trocam o modo, `F` abre a foto, `C` caminha, `T` alterna a planta;
no filme e na simulação, espaço pausa e `Esc` fecha.

## Três modos

A barra de baixo troca o modo de uso:

- **👀 Visitar** (padrão): só a casa, sem painéis. Atalhos dos cômodos (Sala, Jantar e office,
  Cozinha, Quarto, Banheiro) levam a câmera até lá na altura dos olhos; **Maquete** e **Planta**
  voltam para a visão geral; o chip **☀** abre a hora do sol. Nada se mexe sem querer.
- **✏️ Arrumar:** catálogo com miniaturas, arrastar, girar e editar móveis, paredes e cenários.
  O painel do móvel mostra primeiro as ações rápidas (Girar, Espelhar, Abrir, Duplicar, Remover),
  o formato e o material; cores, medidas, distâncias e área de uso ficam em gavetas.
- **📏 Conferir:** vista de cima com as áreas de uso pintadas (verde = ok, amarelo = apertado,
  vermelho = não cabe) e um relatório automático: espaço livre na frente de cada móvel,
  lugares em cada mesa (45 cm por pessoa no mínimo), se dá para entrar no banco e o giro das
  portas. Clicar num item do relatório seleciona o móvel; **Arrumar este móvel** leva ao modo
  de edição.

As ferramentas da tela (Andar, Planta, Cortar, Foto, Inteiro) ficam na coluna à direita.

## A casa em uso

- **Simular › Abrir tudo (simulação de uso):** tudo abre e fecha ao mesmo tempo, em laço, como um gif:
  as três portas, guarda-roupa, criado-mudo, armários da cozinha, geladeira, armário aéreo,
  península, TV giratória, sofá retrátil, cortinas, cadeiras sendo puxadas e o fogão aceso.
  Dá para pausar e girar a câmera (ou andar por dentro) enquanto isso.
  Com **📏 medidas** ligadas: a faixa laranja mostra quanto cada coisa avança ("abre 48 cm",
  "puxa 32 cm", crescendo junto); com tudo aberto aparece quanto sobra até o próximo obstáculo
  ("sobra 7 cm · estante") ou em que bate; o giro de cada porta; a entrada do banco; e o
  espaço livre das áreas de uso (lados da cama, sentar e levantar…). Verde = folgado (60 cm
  ou mais), amarelo = apertado, vermelho = não dá. Fica mais fácil de ler na vista **Planta**.
- **🎬 Filme (um dia no apartamento):** uma pessoa acorda às 7h, abre a cortina e o
  guarda-roupa, vai ao banheiro, abre a geladeira, acende o fogão, gira a TV para a mesa,
  toma café, trabalha no escritório, sai, volta à noite, vê TV no sofá estendido e vai dormir.
  Ela anda por caminhos livres calculados na planta (desvia dos móveis), e a hora e a luz do
  sol acompanham a cena. Pausar, 1×/2×/4× e fechar ficam no alto.
- Nada disso altera o layout: ao fechar, tudo volta como estava.

Mora uma pessoa: quem janta não está no escritório. Por isso a cadeira do escritório e as de
jantar não contam como conflito entre si (`USO_ALTERNADO`, em `src/planta.js`).

## Opções de jantar

Três abas, iguais em tudo menos na mesa. Nas duas: **só o banco** (sem cadeiras de jantar),
**península com 32 cm** de profundidade (cabe um prato ou uma panela; o corredor da cozinha
fica com 84 cm), bancada do escritório **110 × 61 cm** no canto (encostada na parede das janelas e
terminando onde a janela de 115 começa), armário aéreo com **nicho do micro-ondas** e lavatório com **recorte na pedra**
para a porta do banheiro passar.

| Aba | Mesa | Entrada no banco | Mesa ao alcance (sentado no banco) |
| --- | --- | --- | --- |
| Mesa quadrada 88 | 88 × 88, a da planta final | trecho de 29,5 cm (apertado) | 0,5 cm |
| Mesa redonda 80 | Ø 80, pé central | trecho de 45 cm; ~51 cm na quina da bancada de trabalho | 13 cm |
| **Redonda 70** | **Ø 70, pé central, junto à península** | **trecho de 53 cm; ~60 cm na quina** | **13 cm** |

No filme, a pessoa toma café no banco: entra pela faixa livre e escorrega até o meio da mesa.
Saíram o pendente de papel de arroz e a costela-de-adão. O tamanho e a posição da mesa redonda
se mudam direto no modo Arrumar (por isso não há mais a aba "afastada").

## Dia a dia (Simular › Dia a dia)

Testes de uso com a pessoa, medidos direto na planta da aba. Cada teste roda em laço, mostra
no chão a cota do espaço que sobra e dá um veredito (verde, amarelo ou vermelho):

| Teste | O que mede |
| --- | --- |
| Cozinhar no cooktop | espaço livre na frente do cooktop (bom: 90 cm; mínimo: 70) |
| Tirar a assadeira do forno | o que sobra atrás da porta do forno aberta, que desce 46 cm |
| Abrir a geladeira | o que sobra atrás da porta aberta |
| Trabalhar na mesa | espaço atrás da mesa para a cadeira e profundidade do tampo |
| Sentar no banco para comer | por onde se entra no banco, ou se é preciso puxar a mesa |
| Puxar a cadeira da mesa | espaço atrás da cadeira mais apertada |
| Abrir o sofá e ver TV | passagem que sobra com o assento estendido |
| Abrir o guarda-roupa | o que sobra na frente das portas abertas |
| Circular em volta da cama | laterais e pé da cama |
| Usar o banheiro | frente do vaso e giro da porta |

Embaixo do veredito aparece **o mesmo teste em todas as abas**; tocar numa delas troca de aba
sem sair do teste. Serve para comparar a planta atual com o estudo da arquiteta. O que fica acima
da cabeça (pendente, prateleiras altas) some durante o teste para não tapar a cena.

## Estudo le.vá 02 (abas "Estudo le.vá")

Duas abas com o **Estudo Preliminar 02 da le.vá arquitetura** (opção 01), medido na planta de
layout 1/50 e nos renders. Elas não mexem nas outras abas. As duas são iguais, menos a estante:
na primeira as prateleiras ficam em montantes do rack até o teto; na "(suspensa)" ficam
penduradas no teto.

- **Jantar e office:** mesa de trabalho em nogueira 100 × 45, banco de 130 com almofadas
  terracota, mesa redonda Ø80 de pé central com 2 cadeiras dobráveis de metal (variante
  "Dobrável (bistrô)"), pendente de papel e barrado pintado bege até 90 cm.
- **Cozinha:** península 152 × 45, bancada em nogueira com forno sob o cooktop, nicho aberto ao
  lado do shaft, aéreo azul só do lado da geladeira (com nicho do micro), **coifa de parede**
  piramidal com duto até o teto, **purificador** na parede e **torre da geladeira** (laterais e
  armário de duas portas em cima).
- **Estar:** peça única "Rack com prateleiras": rack de 4 portas com a TV apoiada, abajur e máquina
  de escrever, e as prateleiras com livros, vasos e jiboias. Variantes: montantes até o teto ou
  prateleiras suspensas. Mais fícus e tapete redondo xadrez verde.
- **Quarto:** cama de 120 com cabeceira estofada, criado-mudo, banqueta vinho e tapete de sisal.
- **Banheiro:** gabinete vinho, espelho com nicho de madeira e porcelanato claro.

O modo Conferir aponta duas coisas do estudo:
- **Corredor da cozinha:** fica com 70,5 cm, porque a península tem 45 de fundo.
- **Banco:** fica preso entre a mesa de trabalho, a península e a mesa redonda, e para sentar é
  preciso puxar a mesa.

## Eletrodomésticos e instalações

- **Cozinha — projeto do marceneiro** (variantes "Projeto" da bancada e do aéreo). Cotas em cm, x a
  partir da ponta da geladeira (0) até a do pilar/shaft (215), altura a partir do piso:
  - **Bancada:** tampo de granilite 86,5–90 (60 de fundo); rodapé preto 0–10 recuado 4; corpo de
    57 de fundo. Módulos: gaveteiro A (0–50, 3 gavetas de 25,5), gabinete da cuba (50–110, 2 portas
    de 30 × 76,5, cuba 52 × 42 com centro em x 80 e a 30 da parede, torneira atrás, triturador
    embaixo), gaveteiro B (110–145, 3 gavetas), módulo do forno (145–205: gaveta de assadeiras
    10–27, forno OE5EA 27–73, faixa fixa 73–86,5; cooktop BDD61AE com centro em x 175) e arremate
    fixo (205–215). Sem máquina de lavar.
  - **Aéreo (150–210):** módulo do micro-ondas (0–60, 50 de fundo; nicho de 60 × 45 com o ME20P
    e nicho pequeno de 195 a 210), armário (60–145, 35 de fundo, 2 portas de 42,5 × 60 com puxador
    embaixo e prateleira a ~180), módulo do depurador (145–205: vazio até 166, depurador DE6RB de
    166 a 187,6, porta de 60 × 22 em cima) e painel fixo (205–215, de 166 a 210). Termina antes do
    pilar.
  - **Azulejo** 10 × 10 branco com rejunte azul-marinho: de 90 a 150, e até 166 atrás do cooktop.
  - **Geladeira** IF41S (inox) ou IF41B (preta), 60,4 × 71,2 × 176,9, duplex com freezer em cima,
    puxadores à esquerda e dobradiça à direita (abre para o lado da porta de entrada); 4 cm da
    bancada e 5 cm da parede.
  - **Purificador de água** (16 × 35 × 42, cinza) suspenso na parede sob o módulo do micro-ondas,
    centrado em x 30, de 113 a 148 do piso: sobram 23 cm para o copo e o tampo fica livre. O trecho
    de 116 a 145 também fica livre para preparo.
  - **Piso** da cozinha em vinílico de madeira, igual ao da sala.
- **Chuveiro** na parede do fundo do box; **ar-condicionado split** na parede do fundo da sala
  (sobre o banco) e na parede do pé da cama, no quarto.

## Usabilidade (celular e PC)

- **Simular:** as três simulações (Abrir tudo, Dia a dia e Filme) ficam num botão só na coluna da
  direita; ele abre as opções ao lado e fecha ao escolher, ao tocar fora ou com Esc.
- **Ícones de traço** iguais em toda a coluna de ferramentas, com o nome embaixo de cada um.
- **Celular com um móvel selecionado:** a bússola e os rótulos de cômodo e de janela saem da tela
  para não cobrir o móvel; as ações ficam em 4 colunas; a gaveta abre com "Ver todas as opções".
- **Listas que rolam para o lado** (abas de planta e atalhos de cômodo) esmaecem na borda direita,
  mostrando que há mais.

- **Nada se mexe sem querer:** o primeiro toque só seleciona; arrastar um móvel só funciona com
  ele já selecionado (arrastar em outro lugar gira a câmera).
- **Tamanho com as mãos:** o móvel selecionado mostra setas azuis nas laterais (e no topo, na vista
  3D). Arraste uma seta e a largura, profundidade ou altura muda de 1 em 1 cm, com o lado oposto
  parado; a medida aparece no alto da tela.
- **Navegar:** botões ＋/－ (ou teclas + e −), toque duplo aproxima naquele ponto, os botões dos
  cômodos enquadram cada ambiente (no Visitar levam até lá caminhando) e **Focar** enquadra o
  móvel selecionado.
- **Celular, modo Arrumar:** o painel do móvel é uma gaveta baixa (nome, ações, setas de mover
  5 cm e medidas); "mais opções" expande. A vista sobe para o móvel ficar visível acima dela.
  Os conflitos ficam numa etiqueta que abre com um toque.
- **Girar arrastando:** a alça redonda azul, no canto do móvel selecionado; arraste em volta dele
  e ele gira de 90 em 90°.
- **Encostar sozinho:** ao arrastar, a até 12 cm de uma parede ou de outro móvel, ele encosta
  (aparece "Encostado: …"). No PC, segure Alt para soltar livre.
- **Alinhar:** com um móvel selecionado, toque em **Alinhar** e depois no(s) outro(s) (no PC,
  Shift + clique). Aparecem Esquerdas, Centros, Direitas, Topos, Meios e Bases, como na vista de cima.
- **Régua (📐 Medir ou tecla M):** toque em dois pontos; encaixa nas bordas de paredes e móveis e
  endireita medidas quase retas. Mostra o total e, na diagonal, ↔ e ↕. "Limpar" apaga.
- **Menu ⋯ Mais:** imagem PNG, salvar, exportar/importar layout, modelo 3D e voltar ao original.

## Como usar

| Ação | Como |
| --- | --- |
| Girar a câmera | arrastar no espaço vazio (dedo único no celular) |
| Deslocar a vista | botão direito, ou dois dedos |
| Vista de cima ↔ 3D | botão **Vista de cima** ou tecla `T` |
| Ver o interior | **Cortar paredes** (baixa as paredes para 1,10 m) |
| Mover móvel | clicar e arrastar no piso (encaixe de 5 cm); setas = 5 cm, Shift+setas = 25 cm |
| Girar 90° | `R` (Shift+R ao contrário) ou botões no painel |
| Medidas e cores | painel à direita, com o móvel selecionado |
| Adicionar / remover | catálogo na lateral / `Delete` |
| Desfazer / refazer | `Ctrl+Z` / `Ctrl+Shift+Z` |
| Mover parede | clique na parede para selecioná-la, depois arraste (encaixe de 5 cm) |
| Medidas de um ambiente | clique no piso do ambiente |
| Portas e janelas | no painel da parede: posição a partir do canto, largura, altura, peitoril |
| Demolir | marque "Pode ser derrubada" na parede; depois é um clique na seção Demolição |
| Cenários | abas no topo; `+` duplica o cenário atual; clique duplo renomeia |
| Salvar | automático no navegador; **Arquivo** exporta/importa `.json` |
| Formato e material | painel do móvel: **Formato** (ex.: sofá com chaise, reto ou retrátil) e **Material** (linho, veludo, bouclê, couro…) |
| Abrir e usar | botão azul **Abrir portas / Estender / Abrir baú…** no painel do móvel |
| Distâncias | cotas pretas no piso ao redor do móvel selecionado; clique e digite a distância |
| Cantos | lateral **Cantos**: home office, jantar, TV, dormir… com área e lista de móveis |
| Foto realista | botão **📷 Foto**: escolha o cômodo e a hora, toque em **Fotografar**; em 1 a 3 minutos a foto aparece, com **Mais clara/Mais escura** e **Salvar foto** (no celular abre o Compartilhar → Salvar imagem) |
| Pintura | painel da parede: **Pintura** muda a cor de cada parede |
| Caminhar | botão **🚶 Caminhar** (ou `C`): arraste para olhar, toque no piso para andar, W/A/S/D |
| Luz do sol | seção **Luz do sol**: data, hora (4h–20h) e ▶ **Passar o dia**; a bússola no canto mostra o norte |
| Imagem | botão **PNG** (com as áreas, a data e a hora do sol) |
| Modelo 3D pronto | **Arquivo → Importar modelo .glb**, informando a escala em cm |

Aviso de colisão: o móvel fica marcado em vermelho e o conflito aparece no canto da tela.
Cadeiras podem entrar embaixo de mesas sem aviso; tapetes e box não geram aviso.

## Planta final (BePê)

A aba **Mesa quadrada 88** é a planta do estudo preliminar, medida na imagem (2,55 px/cm) e decorada
com o moodboard das referências:

- **Paleta:** freijó (`#a8784f`), azul-acinzentado (`#5d6c84`), terracota (`#8f4325`),
  mostarda (`#b8892c`), vinho (`#5e1a2a`), creme e grafite.
- **Materiais:** granilite nos tampos, azulejo 10×10 com rejunte azul-marinho na cozinha e no
  banheiro, veludo no sofá, tweed no banco, xadrez vichy na cama, cabeceira canelada, linho e
  voil nas cortinas.
- **Peças das referências:** estante divisória vazada com TV giratória (botão "Girar a TV"),
  sofá retrátil de veludo terracota, arandela articulada preta, moldura ondulada com fotos,
  mesa carretel vinho, tapeçaria sobre a cama.

O que é interpretação da planta (fácil de trocar no painel do móvel):
o bloco entre a bancada de trabalho e a península virou **banco de jantar** (a mesa encosta nele);
a península tem 90 cm de altura (e 32 cm de profundidade); a cama ficou com 128 × 188 (na planta mede ~120 × 186).
O banheiro tem 2,64 m² contando o shaft; a área livre, sem o shaft, é 2,37 m².

## Realismo

- **Na tela:** materiais físicos (veludo com brilho, madeira com veio, metais que refletem),
  sol calculado por data e hora, sombras suaves e **oclusão ambiente** (as sombras de contato
  nos cantos e sob os móveis). No celular a oclusão começa desligada.
- **📷 Foto realista:** simula o caminho da luz (traçado de raios, com `three-gpu-pathtracer`):
  a luz rebate nas paredes, atravessa as cortinas, reflete no piso e nos metais. Escolhe-se onde
  (um cômodo ou a vista atual) e quando (manhã, meio-dia, fim de tarde, noite); enquanto a foto
  é revelada (1 a 3 minutos) a câmera fica parada. No fim, um filtro usa a imagem normal como
  guia para tirar o granulado sem borrar as bordas, e a exposição se ajusta sozinha.
  Nos cômodos a foto tem teto e a luz entra só pelas janelas; na vista de fora é uma maquete
  sem teto.

## Apartamento decorado

Cada móvel do catálogo é desenhado em detalhe (pés, almofadas, puxadores, livros, louça) com
materiais que reagem à luz: madeira com veio, linho, veludo com brilho, bouclê, couro, mármore,
granito, azulejo, vidro, metal. Ele continua editável: medidas, cores, **formato** e **material**.

- **Móveis que funcionam:** guarda-roupa (correr ou abrir), gavetas, cama baú, sofá retrátil,
  mesa extensível, armários da cozinha, geladeira, box, persianas e cortinas abrem e fecham.
  Abertos, contam nas colisões: dá para ver se a porta do armário bate na cama.
- **Áreas de uso:** cada móvel sabe o espaço de que precisa (afastar a cadeira, sentar no sofá,
  abrir o armário, os lados da cama). Em verde no piso; em vermelho se algo estiver no caminho.
  O giro das portas do apartamento também é conferido.
- **Distâncias:** com um móvel selecionado aparecem as cotas até a parede ou o móvel mais
  próximo em cada direção. Clique numa cota (ou use o painel) e digite a distância desejada.
- **Cantos:** marque as funções do apartamento (home office, TV, jantar, dormir…). Cada canto
  mostra a área, quanto está ocupado e a lista de móveis com medidas.
- **Caminhar:** visita na altura dos olhos, com teto; à noite as luminárias acendem.
- Na vista de cima, o que fica no alto (pendentes, prateleiras, armário aéreo) é ocultado.

## Áreas

- **Área útil** de cada ambiente = por dentro das paredes (é o que aparece no rótulo).
- **Construída** = contorno externo, com as paredes, comparada aos 32 m² da construtora.

Com o interior de 420 × 700 cm e paredes externas de 12 cm, a construída dá **32,15 m²**
(+0,5% sobre os 32 m²). A área útil somada dá 28,59 m² (estar/jantar 15,66, cozinha 3,09,
quarto 7,20 e banheiro 2,64): os ~3,5 m² de diferença são as paredes e o shaft da cozinha.
Por isso não foi preciso mudar a escala. Se as paredes forem mais grossas, basta mudar a
espessura no painel da parede: tudo recalcula.

## Sol

A posição do sol é calculada para a Barra Funda, em São Paulo (23,5° S, 46,7° O, horário de
Brasília), pela data e pela hora escolhidas, com precisão de cerca de 1°. Como o apartamento
pega o sol da manhã, as janelas da parede esquerda estão voltadas para o **leste**. Se a
orientação real for outra (nordeste, por exemplo), mude em "Janelas voltadas p/"; o local e a
orientação ficam em `local` e `orientacao`, no início de `src/planta.js`.

## Planta

Medida nos prints dos dois cenários (1,43 px/cm): estar/jantar e cozinha na metade de cima;
quarto (300 × 240) e banheiro (110 × 240) embaixo, separados da sala por uma parede com os vãos
de 78 e 70. A porta de correr de 2 folhas e o painel fixo são móveis (catálogo "Divisórias"),
porque mudam de lugar entre os cenários. Quando a planta original muda, `revisao` em
`src/planta.js` sobe e um layout salvo com a planta antiga fica guardado como cópia no navegador.

## Organização

```
apartamento/
  simulador.html      ← o arquivo final (gerado; é este que se abre)
  src/planta.js       ← DADOS: paredes, portas, janelas, ambientes e os cenários (planta final + 3 jantares)
  src/catalogo.js     ← DADOS: catálogo de móveis (formas, formatos, movimentos, áreas de uso)
  src/app.js          ← aplicação, em seções numeradas (1. Configuração … 12. Início)
  src/pagina.html     ← estilo e interface
  vendor/             ← three.js r170 empacotado (e o arquivo de entrada usado para gerá-lo)
  montar.mjs          ← junta tudo em simulador.html
  index.html, sw.js, app/  ← só para o site: redireciona, guarda offline, manifesto e ícones
```

Depois de editar algo em `src/`, rode `node apartamento/montar.mjs` para regenerar o
`simulador.html`.

### Móveis a partir de formas

Cada item do catálogo é uma lista de caixas, cilindros e esferas cujas medidas podem ser
expressões com `L`, `P` e `A` (largura, profundidade e altura do móvel). Por exemplo, um
puxador com `x: 'L/2-6'` fica sempre a 6 cm da borda, qualquer que seja a largura. É isso
que deixa redimensionar sem deformar pés e puxadores. A explicação completa está no topo de
`src/catalogo.js`.

### Preparado para depois

Cotas na tela, texturas, modo caminhada e pontos elétricos têm lugar marcado na seção
"11. Extensões futuras" de `src/app.js`. A planta já tem o campo `pontosEletricos`, que
acompanha as paredes quando elas são movidas.

## Limites conhecidos

- Paredes só na horizontal ou na vertical (não há paredes inclinadas).
- Modelos `.glb` com compressão Draco ou KTX2 não abrem; exporte sem compressão.
- O `.glb` importado fica guardado no navegador (IndexedDB); para levar a outro computador,
  use **Exportar layout**, que inclui o modelo no `.json`.
