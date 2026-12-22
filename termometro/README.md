# Finanças do BP

O caderno de contas da planilha, virado app. (O nome de antes era Termômetro, e
o código ainda o usa por dentro: pasta, chaves do aparelho, nome do cookie.) Entradas, saídas e o saldo de cada
dia, no iPhone e no computador, com os dois sempre iguais.

Não é um app de finanças genérico: é a aba de um ano da **Planilha do Breno —
Termômetro**, com a mesma lógica, o mesmo rodapé e a mesma pergunta no centro —
**dá até o fim do mês?**

Quem quer só colocar no ar, sem mexer em código: [`docs/COLOCAR-NO-AR.md`](docs/COLOCAR-NO-AR.md).

## A lógica, que é a da planilha

Cada dia tem três colunas — **Entrada**, **Saída** e **Diário** — e um saldo que
anda linha a linha:

    saldo do dia = saldo de ontem + Entrada − (Saída + Diário)

O saldo atravessa o mês e vira para o mês seguinte; janeiro começa no saldo de
abertura do ano. Por isso o cálculo é sempre do ano inteiro de uma vez: pedir
"só março" seria pedir um número que depende de janeiro.

O rodapé de cada mês traz o que a planilha trazia: entradas, saídas, diário,
saída total, média por dia, entrada sua (sem repasse de fora), investido e
quanto isso é da sua entrada, o rateio do apartamento, performance e saldo de
fechamento.

O motor está em [`src/lib/calculo.ts`](src/lib/calculo.ts) — função pura, sem
banco e sem tela. É a única fonte dos números, e `src/lib/calculo.test.ts`
tranca cada regra.

### Três coisas que a planilha fazia errado, e aqui não

Não é implicância: cada uma mudava um número que se olhava para decidir alguma
coisa.

1. **A média diária dividia por 30 fixo.** Em janeiro, que tem 31 dias, ela
   somava os 31 e dividia por 30 — o gasto médio saía maior do que foi. Aqui
   divide pelos dias que o mês tem.
2. **Janeiro não tinha a soma das entradas.** A célula simplesmente não existia,
   e a "performance" do mês saía como se nada tivesse entrado no ano inteiro.
3. **Havia dinheiro lançado num dia 31 de novembro.** A linha existia na
   planilha porque todo mês tinha 31 linhas; novembro não tem 31 dias. O valor
   entrava na conta do ano, mas ficava fora do último dia do mês. Na importação
   ele desce para o dia 30, e o app avisa que fez isso.

## Categorias: para onde o dinheiro foi

O saldo responde "quanto sobrou". A categoria responde **"sobrou pouco por
quê"** — e é a segunda que faz alguém mudar alguma coisa, porque ela aponta um
lugar onde dá para mexer.

Cada lançamento guarda uma categoria (ou nenhuma, que é resposta válida e é como
estão os 815 que vieram da planilha). A aba **Totais** soma por ela, uma coluna
por vez: entrada e saída não se comparam na mesma lista, e o que se quer saber é
sempre "das minhas saídas, quanto foi para o apartamento".

Três decisões que essa parte carrega:

- **A categoria é texto no lançamento, não uma tabela com chave estrangeira.**
  São umas quinze, escolhidas numa lista de botões. Uma tabela cobraria uma
  junção em toda leitura e deixaria linha órfã a cada renomeação. A lista mora
  em `Ajuste`, que já sincroniza.
- **Uma categoria vale em mais de uma coluna.** "Transporte" é gasto do dia a
  dia quando é o aplicativo da esquina e é saída quando é o seguro do carro.
  Amarrar cada categoria a uma coluna obrigaria a inventá-la duas vezes, com
  dois totais que ninguém quer separados.
- **Apagar uma categoria não apaga o passado dela.** O lançamento guarda o
  identificador; se a categoria some da lista, o identificador vira o nome e a
  linha continua nos totais.

A lista já vem preenchida ([`src/lib/categorias.ts`](src/lib/categorias.ts)). Uma
tela vazia pedindo que alguém invente um sistema de classificação antes de poder
lançar um almoço é o jeito mais seguro de ninguém classificar nada — e o palpite
é todo editável em Ajustes. **Renomear troca só o nome, nunca o identificador**,
que é o que está gravado em cada lançamento: corrigir "Mercado" para
"Supermercado" renomeia também nos totais de janeiro.

### Classificar o passado

Os lançamentos que vieram da planilha nasceram sem categoria — ninguém escreveu
essa informação lá. Um por um, 815 vezes, ninguém classifica, e a aba Totais
ficaria para sempre dizendo "sem categoria, 96%", que é o mesmo que não ter
categoria nenhuma.

A saída é a nota ([`src/lib/classificar.ts`](src/lib/classificar.ts)). A planilha
repetia "aluguel" doze vezes, "salário" doze vezes — e quem diz "aluguel" uma vez
está dizendo das doze. Juntados por tipo e nota, centenas de lançamentos viram
**uma dúzia de decisões**, ordenadas do maior para o menor em dinheiro: é onde
está o que muda a resposta da tela, e é por onde vale começar quando a paciência
dá para três toques.

O convite mora em dois lugares e some sozinho quando não sobra nada: em Ajustes,
e na própria linha "Sem categoria" da aba Totais — exatamente onde ela incomoda.

## As abas

*(A aba Hoje saiu em dezembro de 2026; veja "Sem a aba Hoje" no fim. O texto abaixo fica como histórico.)*

**Hoje** era onde o app abria. Responde as duas perguntas de quem está com o
celular na mão depois de gastar algo: quanto eu tenho, e quanto ainda posso
gastar. A segunda é uma conta de verdade, não um palpite:

    dá por dia = (saldo de ontem + o que ainda entra − o que ainda sai
                  − o que já gastei hoje) ÷ dias que faltam no mês

As contas que ainda vêm entram na conta; o gasto do dia a dia *previsto* não —
é justamente ele que está sendo calculado. Arredonda para baixo, porque é melhor
sobrar do que faltar. Está em `sobraPorDia`, em
[`src/lib/calculo.ts`](src/lib/calculo.ts), com os testes em
[`src/lib/sobra.test.ts`](src/lib/sobra.test.ts).

**Mês** é a planilha: cinco colunas — dia, entrada, saída, diário, saldo — uma
cor por coluna, e o dia de hoje marcado com uma barra azul, para o qual a lista
já abre rolada. A **linha inteira** abre o dia: o número, qualquer valor, o
saldo, e o branco entre eles. O clique mora na linha e o botão do dia fica sem
ação própria — ele existe para o teclado e o leitor de tela terem um alvo com
nome, e o clique dele sobe até a linha. Cinco botões por linha fariam o leitor
de tela anunciar cinco vezes a mesma coisa. A exceção são as colunas de valor:
o toque numa delas lança direto naquele tipo (Entra, Débito/Pix, Crédito), sem
escolher depois.

**Totais** é para onde o dinheiro foi, por categoria, num mês ou no ano inteiro.
**O que vem** é tudo o que está marcado daqui até o fim do ano, sem o gasto do
dia a dia — ele não é compromisso, é o que sobra depois deles.

A barra de baixo tem cinco nomes, e a escolha de quem fica nela não é por
importância e sim por postura: Hoje, Mês, Totais e O que vem se olham de pé, na
fila do mercado. **Ano**, **Fixos** e **Ajustes** se olham sentado, e vivem atrás
de **Mais** — um toque a mais não custa nada para quem já sentou.

### O computador não é um celular grande

A partir de 1024 px a barra de baixo dá lugar a um **menu lateral**, e as duas
nunca aparecem juntas: duas navegações na mesma tela são duas respostas para
"onde eu estou". Na lateral cabem todos os destinos, porque esconder Ano, Fixos
e Ajustes atrás de "Mais" é uma conta do celular — repeti-la num monitor seria
economizar espaço que sobra. O botão de lançar também muda de papel: na barra
ele aparece em duas telas, na lateral vale para todas.

O espaço que sobra vira segunda coluna onde ela responde alguma coisa:

- **Mês**: o rodapé sobe para o lado da tabela. Empilhado, ele ficava depois de
  trinta linhas — e é justamente o resumo que se quer olhar *junto* com elas.
- **Totais**: o período e o total ficam fixos à esquerda enquanto a lista de
  categorias rola.
- **Hoje**: o saldo e os botões à esquerda, o que foi lançado à direita.
- **O que vem** e **Classificar**: duas colunas de cartões, porque são listas
  longas de coisas independentes.

O que não ganha nada com a largura — Ano, Fixos, Ajustes — fica centralizado e
com a mesma medida de leitura. Esticar um formulário até 1.400 px não o torna
melhor; torna-o mais difícil de ler.

A previsão dos fixos vai até **dezembro do ano seguinte**, não até dezembro
deste. Em outubro, "até dezembro" são dez semanas de futuro — pouco para decidir
qualquer coisa que atravesse o Ano-Novo, e a vida atravessa.

O ano vira sozinho. Um ano começa onde o anterior terminou, e o app encadeia os
anos que tem em vez de esperar alguém digitar o saldo de abertura em 1º de
janeiro. Um saldo digitado à mão continua valendo e interrompe a corrente — é
como se conserta uma diferença sem mexer no passado.

## O teclado é do app, não do iPhone

O teclado numérico do iOS **não tem a tecla de mais**. Enquanto o valor era um
campo de texto comum, a soma que a planilha ensinou — `195+15+83` — só
funcionava em computador.

Por isso o lançamento tem teclado próprio, com `+ − × ÷` e um visor que mostra o
resultado enquanto se digita. Os dois tipos de sinal fazem coisas diferentes, de
propósito:

- **`+` separa em vários lançamentos**, como a planilha fazia dentro da célula:
  `195 + 15 + 83` vira três linhas, cada uma com sua nota, que dá para apagar
  sozinha.
- **`× − ÷` são conta dentro de um valor só**: `3 × 50` é um lançamento de 150.

O leitor da conta é puro e vive em
[`src/lib/calculadora.ts`](src/lib/calculadora.ts) — ele recusa valor negativo e
divisão por zero, e o teclado nunca deixa digitar dois operadores seguidos.
Cada parcela sai arredondada ao real ainda na conta (`100/3` são três de R$ 33):
o visor, a contagem de parcelas e o que vai para o banco são o mesmo número.

Há um teto de valor, R$ 10 milhões (`TETO_CENTS` em `dinheiro.ts`), aplicado no
teclado, nos campos simples, no atalho da Siri e no `/api/sync`. Não é frescura:
a coluna do banco é um inteiro de 32 bits, e um dedo que repetia dígitos criava
um lançamento que passava por tudo, estourava o banco ao subir e **travava a
sincronização para sempre** — o lote inteiro falhava junto. Hoje o servidor
valida linha a linha e devolve as recusadas com nome e motivo; as boas entram.

**Esse teclado não tem tecla de vírgula**, e por isso `avaliar` lê o que está
escrito como reais inteiros: `66` é R$ 66 e `1.234` é R$ 1.234. Quem preenche o
campo por fora — a edição de um lançamento, um atalho de lançamento rápido —
passa por `paraOTeclado`, que escreve no mesmo idioma. Enquanto isso não
existia, abrir um lançamento de R$ 66 para editar mostrava `66,00`, a conta lia
6.600 e **salvar multiplicava o valor por cem**. O teste que tranca isso é a ida
e a volta: o que sai para o campo, lido de novo, vale o mesmo dinheiro.

## Atalhos de lançamento rápido

Quase todo gasto do dia a dia é repetido: o mesmo almoço, o mesmo café, a mesma
condução. Lançar cada um custava quatro toques — abrir, escolher a coluna,
escolher a categoria, escrever a observação — e só o valor mudava.

Um atalho guarda as três respostas que não mudam e deixa na tela só a que muda.
Eles aparecem numa fileira embaixo de **Lançado hoje**, rolando de lado no
celular e quebrando em linhas no computador; montam-se em **Ajustes → Atalhos
rápidos**, com nome, coluna, categoria, observação e um valor sugerido opcional.

Duas decisões que valem explicação:

- **Tocar num atalho abre a folha de sempre, já preenchida — não grava
  direto.** É um toque a mais e um arrependimento a menos: um botão que lança
  sozinho é um jeito novo de registrar R$ 40 sem ver, e desfazer custa mais caro
  do que conferir.
- **Apagar todos deixa a fileira vazia, e ela fica vazia.** A lista começa com
  três palpites genéricos, porque um recurso que nasce invisível não é usado;
  mas quem apagou os três não quer os três de volta na próxima abertura. As
  categorias fazem o contrário, e ali está certo — um app sem categoria nenhuma
  não classifica nada.

Como as categorias, a lista mora em `Ajuste`, a tabela chave/valor que já
sincroniza entre o celular e o computador: é uma lista curta, e uma tabela
própria cobraria uma junção em toda leitura e uma linha órfã a cada renomeação.
Ver [`src/lib/atalhos.ts`](src/lib/atalhos.ts).

## O que a tela Hoje sabe dizer

Quem abre o app está com o celular na mão depois de gastar e quer uma resposta,
não um relatório. O cartão preto responde em três linhas:

- **Saldo agora** — o de ontem mais o que entrou menos o que saiu. Com cartão cadastrado e fatura em aberto, o número grande passa a ser a **Sobra** (a conta menos a fatura em aberto), e o saldo da conta fica logo abaixo.
- **Mês com cartão** — as colunas são Entra, Sai (tudo o que não foi no crédito: contas, Pix e débito), Créd., Fatura (o acumulado em aberto, que cresce a cada compra no crédito) e **Conta** (o saldo, como no app do banco). Abaixo da tabela, uma linha traz a **Sobra** do fim do mês (a conta menos a fatura em aberto). Pagar a fatura não muda a Sobra: a conta e a fatura caem juntas (`faturaPorDia`, em `lib/fatura.ts`).
- **Parcelado no crédito** — ao lançar um gasto marcado "No crédito", o seletor "Em Nx" cria uma compra por mês (o valor digitado é o de cada parcela), cada uma na fatura do seu mês. As parcelas futuras não tiram a estimativa do dia delas, e só pesam na Sobra a partir da data em que caem. A aba Crédito lista as próximas faturas e o total já comprometido.
- **Pagar a fatura** — o toque simples assume hoje e o total do app. "Outro dia ou valor, ou já lancei" abre o pagamento com o dia e o valor que o banco cobrou, e deixa apontar uma saída que você já tinha lançado (ela vira o pagamento, sem descontar duas vezes). As faturas pagas na aba Crédito abrem para corrigir ou desfazer. Uma fatura sem saída viva (apagada ou paga por fora) continua devida na coluna Fatura e na Sobra: só sai quando a conta cai.
- **O que o app escreve sozinho, e o que ele respeita** — só três coisas nascem sem você lançar: a estimativa do gasto do dia (liga e desliga na aba Crédito), a previsão dos fixos (salário, aluguel) e a saída prevista de cada fatura (a soma das compras). Todas aparecem como previstas e entram na Conta até você confirmar em "Aconteceu mesmo?" (cartão no Hoje e agora também no Mês). A saída da fatura que você acertar à mão (valor ou dia) fica marcada (`FATURA_AJUSTADA`) e o app não a recalcula mais. Uma fatura sem pagamento lançado deixa a coluna Fatura no vencimento, e depois de 45 dias passa a contar como paga.
- **Recomeçar do zero** — Ajustes → "Recomeçar do zero" (`/recomecar`). Gera no aparelho um PDF (resumo dos meses, gastos por categoria, faturas, fixos e todos os lançamentos; `lib/relatorio.ts` + `lib/relatorio-pdf.ts`, com jsPDF carregado só ao tocar) e o backup JSON; só depois libera apagar lançamentos e fixos e recomeçar do saldo e da fatura atual que a pessoa informa (`loja.recomecar`). Cartão, categorias e padrões ficam.
- **Nomes** — a coluna Saída virou **Débito/Pix** (o que sai da conta na hora) e **Diário** é o gasto do dia a dia, no cartão por padrão. As marcações "Investimento" e "Apartamento" ficam recolhidas no formulário ("Marcações para o fim do mês"), e escolher a categoria de mesmo nome já as liga. **Ajustes** tem cinco abas: Geral (saldo, rateio, cartão), Lançar (pagamento padrão, previsão do dia, botões do Gastei, atalhos), Categorias, Dados (importar, exportar, recomeçar) e Conta (pessoas, sincronização, versão, sair).
- **Fatura acertada à mão vale em todo lugar** — o valor que você coloca na saída da fatura (o do banco) é o da Conta, da coluna Fatura, da Sobra e do "Paguei a fatura" (`valorDaFatura`). Só vira "acertada" quando valor ou dia mudam de verdade. O app também não cria previsão de fatura para vencimento que já passou, não recalcula antes da primeira sincronização, e o servidor limita o relógio do aparelho a 5 minutos à frente. A previsão dos fixos usa id estável (`prev-<fixo>-<dia>`), então dois aparelhos não duplicam o salário. Notificações de estorno/cancelamento são recusadas, e o relatório não conta o pagamento da fatura como gasto de categoria.
- **Mês com cartão, rodada 3** — a tabela tem cinco colunas (Dia, Entra, Déb/Pix, Diário, Conta; o "Diário" é o que foi no cartão no dia). Colada embaixo, uma linha de **Total** soma cada coluna e, com cartão, mostra a **Fatura do cartão** (e quando vence) e a **Sobra**. A barra fixa "Lançar" saiu: o botão "+ Lançar" mora no topo do Mês e o Hoje tem os próprios. A barra de baixo é Mês · Hoje · Crédito · Totais · Mais ("O que vem" foi para Mais). Os textos estão em rem (acompanham o tamanho de texto do iPhone), há anel de foco visível e, no escuro, o cartão escuro e o texto sobre o azul têm contraste.
- **Limite e conferência com o banco** — o cartão aceita um limite opcional (aba Crédito → "Mudar os dias"): a aba mostra a barra "N% do limite usado · R$ X livre" (o usado soma a fatura aberta, a fechada e as parcelas futuras) e o Mês mostra "Limite livre do cartão" na linha de total. "Conferir com o banco" (aba Crédito) pede o valor que o banco mostra e diz de quanto é a diferença, sem corrigir sozinho: na fatura aberta lança a diferença como compra de ajuste; na fechada o valor do banco passa a valer em toda a conta. Passada uma semana sem conferir, um cartão no Mês e no Hoje pergunta de novo ("Depois" adia dois dias).
- **Impostos da empresa** (`/impostos`, em Mais) — o DAS é uma porcentagem do faturamento do mês anterior, o DARF Unificado costuma ser fixo e pode haver uma taxa anual; todos vencem dia 20, com o DAS indo para o próximo dia útil e o DARF para o anterior (`lib/dia-util.ts`, com feriados nacionais). A pessoa digita as notas fixas, a nota que varia e as guias (o app começa vazio); ele escreve as guias dos próximos 12 meses como Débito/Pix previsto (`lib/impostos.ts`, `loja.atualizarImpostos`). No dia 20 ela confirma o faturamento do mês e o DAS do seguinte deixa de ser estimativa. Guia apagada, paga ou acertada à mão não é recalculada. O cabeçalho da tabela do Mês fica congelado ao rolar.
- **Mês: faixas fixas** — o cabeçalho da tabela fica preso no topo (com uma sombra da cor do cartão que cobre a faixa do relógio, para a linha de cima não aparecer através dele) e, no fim, o **Total** e a **Fatura** ficam presos logo acima da barra de baixo enquanto se rola. A Sobra e o limite livre ficam em texto abaixo da tabela. Nas folhas, o botão de confirmar (`Folha` com `rodape`) fica fora da área que rola, então nunca cobre o teclado numérico nem os chips.
- **Sincronização: quem vale** — numa linha sem mudança pendente no aparelho, vale sempre a versão do servidor (antes ganhava o relógio mais adiantado, e um aparelho com a hora errada ficava preso numa versão velha, com números diferentes dos outros). Com mudança pendente, vale a mais nova; se a do servidor for mais nova, a daqui sai da fila. Confirmar um previsto ou salvar uma folha aberta não ressuscita uma linha que outro aparelho apagou.
- **Guias de imposto estáveis** — o plano das guias compara e grava em reais inteiros (antes uma guia com centavos era regravada a cada sincronização); depois de "Recomeçar do zero" as guias voltam; e lançar o pagamento como "DAS", "DARF" ou "TFE" confirma a guia prevista em vez de contá-la duas vezes.
- **Freio de tentativas** — dez códigos errados na mesma origem em 15 minutos bloqueiam a entrada (tela de entrar e `/api/lancar`) até a janela passar (`lib/tentativas.ts`, na memória de cada instância). O corpo de `/api/lancar` tem teto de 10 mil caracteres.
- **Acessibilidade** — o "✓" dos chips é só visual (o leitor de tela já ouve "selecionado" pelo `aria-pressed`), e os links de texto "Mudar os dias" e "Copiar o acerto" têm 44 px de altura de toque.
- **Proporções** — o corpo do texto voltou aos 16 px fixos (seguir o tamanho de letra do sistema do iPhone partia de 17 px e crescia com o "Texto Maior", e o app inteiro ficou grande). Os alvos de toque continuam com 44 px.
- **Totais sem contar a fatura duas vezes** — com o cartão cadastrado, o Débito/Pix do Totais não soma o pagamento da fatura (a do app ou uma lançada como "Fatura"): as compras já estão no Diário, no dia em que foram feitas (`ehPagamentoDeFatura`).
- **Débito automático** — opção no cadastro do cartão. Ligada, a saída prevista da fatura é dada por paga no dia do vencimento (`faturasDebitadas`, em `ajustarFatura`), e o "Aconteceu mesmo?" não pergunta por ela.
- **E se eu comprar…?** — no Hoje e na aba Crédito: digita o valor total, crédito (em N vezes) ou débito/Pix, e vê antes e depois a Sobra do fim do mês, o "dá por dia", as faturas que mudam e o limite livre, sem lançar nada (`lib/simulacao.ts`).
- **Hoje mais curto** — a grade do Gastei mostra onze valores (os seus primeiro) e o "Outro"; o resto fica em "Ver todos os valores". A linha da fatura no Hoje chama-se "Próxima fatura a pagar", para não confundir com a "Fatura" do Mês (o total em aberto no fim do mês). No teclado, o "= R$" só aparece quando há conta (+ − × ÷).
- **Abertura** — o app abre no Mês (a primeira vez que a raiz aparece em cada abertura do app leva ao Mês; o Hoje é um toque na barra).
- **Previsão do gasto do dia** — o botão Ligada/Desligada (abaixo da tabela do Mês e na aba Crédito) liga e desliga o fixo do tipo Diário. Desligado, os dias futuros deixam de contar a estimativa (os R$ 60) e só entra o que é lançado.
- **No fim do mês, se nada mudar** — com fixos e previstos já descontados.
- **Dá R$ X por dia até o fim do mês** — o fechamento previsto dividido pelos
  dias que faltam (hoje incluso), e quanto já foi hoje. É `sobraPorDia` em
  `src/lib/calculo.ts`, a conta que o README prometia desde o começo.

Embaixo do cartão, quando a previsão cruza o zero, uma linha diz **em que dia**
(`primeiroDiaNoVermelho`). E quando um previsto passou da data sem ninguém dizer
se aconteceu, o cartão **"Aconteceu mesmo?"** cobra: um toque confirma, outro
apaga (com desfazer), e "aconteceram todos" resolve a lista de uma vez — porque
previsto vencido distorce o saldo em silêncio.

## "Gastei": o valor e a categoria, dois toques

Na tela Hoje, logo abaixo dos botões de lançar, uma grade de valores. Tocar em
**R$ 15** abre uma confirmação curta, e **tocar numa categoria ali já lança** —
o segundo toque é a escolha, não um "Salvar" a mais. Quem quiser escreve uma
observação antes; quem não quiser categoria tem "Lançar sem categoria"; e
fechar cancela. As categorias vêm na ordem em que você mais usa no Diário, e a
que a observação sugere ganha um contorno. Depois de lançar, o **Desfazer**
fica seis segundos na tela.

Os valores saem dos seus gastos, calculados no próprio aparelho
(`src/lib/valores-rapidos.ts`), numa grade só, em ordem crescente, de até 28
botões:

- **Os seus**, em destaque: os valores que você usa — redondos ou quebrados, o
  R$ 38 do almoço, o R$ 12 do café — com pelo menos duas vezes no último ano.
  O uso recente pesa mais (o peso cai pela metade a cada quatro meses), então o
  valor que você parou de usar sai sozinho e o hábito novo entra logo.
- **Redondos que tapam buraco**: depois dos seus, a grade completa o caminho de
  R$ 5 até onde vão 95% dos seus gastos (nunca menos que R$ 100), sempre com o
  redondo mais longe de tudo o que já está lá. Longe em proporção: mais fina
  embaixo, mais espaçada em cima, sem descer ao de real em real.
- **Outro**, o último botão, abre o teclado para qualquer valor.

Em Ajustes → Botões do Gastei, tocar num botão o esconde (outro entra no
lugar), e dá para fixar um valor que faz falta. A escolha é de cada pessoa e
viaja com a conta.

Em **Totais**, o que não tem categoria conta no total mas não vira linha da
lista: ela é "para onde foi", e "não sei" não é um lugar.

Os atalhos com nome (Ajustes → Atalhos com nome) continuam existindo para o
gasto que tem nome e categoria fixos, e aparecem acima da grade assim que você
cria ou edita o primeiro.

## Pequenas coisas que economizam toques

- **Desfazer** por seis segundos depois de apagar um lançamento. Apagar já era
  marcar `apagadoEm`; desfazer é limpar a marca. Sem confirmação antes — seria
  um toque a mais toda vez, pagando adiantado pelo erro raro.
- **"Lançar um igual hoje"**, dentro da edição: o gasto que se repete sem ser
  fixo.
- **Sugestão de categoria pela nota**: "ifood" foi Comida quarenta vezes; na
  quadragésima primeira a tela oferece, e o dedo decide (`categoriaPelaNota`).
- **Em N vezes**, na saída: o valor digitado é o da parcela, um lançamento por
  mês no mesmo dia (`mesesDepois` prende o 31 ao tamanho do mês), os futuros
  nascem previstos — e o "Aconteceu mesmo?" cobra cada um na data.
- **Buscar** (em Mais): nota ou categoria, sem acento, mais recente primeiro;
  tocar abre para editar.
- **Totais** mostra o período anterior em cinza ao lado de cada categoria — o
  número só diz algo comparado.
- **Fixos** soma o mês: quanto entra, quanto sai, o todo-dia contado dia a dia.
- **Mês → "Copiar o acerto"**: as saídas do apartamento, o total e a parte da
  outra pessoa, prontos para colar na conversa.
- **"E aí Siri, como estou de dinheiro?"** — `GET /api/saldo` com o mesmo
  cabeçalho `x-codigo`, sem lançar nada; a receita está na página do atalho.

## Trazer a planilha para dentro

Em **Ajustes → Importar planilha**, escolhendo o `.xlsx`. O arquivo é lido no
próprio aparelho — ele não sobe para servidor nenhum; o que vai para o banco são
os lançamentos já lidos.

A leitura ([`src/lib/planilha.ts`](src/lib/planilha.ts)) recupera o que estava
guardado em forma de célula:

- **`=195+15+83`** numa célula eram três gastos no mesmo dia. Viram três
  lançamentos separados, cada um com sua nota, que dá para apagar sozinho.
- **O comentário amarelo** da célula ("pagamento fatura", "seguro do carro")
  vira a nota do lançamento.
- **As marcações escondidas no rodapé.** A linha "ENTRADA S/ $PAI" apontava a
  dedo, célula por célula, quais entradas eram dinheiro seu (`=C16`, `=I21+I5`).
  Essas referências são lidas, e as entradas citadas chegam marcadas. O mesmo
  vale para o "INVESTIDO %", que apontava a saída do investimento, e para
  "Saídas Apto".
- **Conta de verdade** (`=D11*0,4`, `=11473-10000`) entra pelo valor calculado,
  com a fórmula preservada na nota — nada se perde.

`npm test` roda as verificações com uma planilha de mentira montada no próprio
teste. Para conferir contra a planilha de verdade, que tem dinheiro dentro e por
isso **não mora neste repositório**:

```sh
PLANILHA=~/Downloads/Termometro.xlsx npm test
```

Esse teste importa a aba e compara, mês a mês, com os números que a própria
planilha mostrava. Os doze meses de 2026 batem ao centavo.

## O termômetro mede o futuro

Em **Fixos** ficam as coisas que se repetem: o salário do dia 5, a fatura do dia
10, os 60 reais de todo dia — e também a diarista de **toda primeira quarta** e o
boleto do **último dia útil**. "Dia 5" dá conta do salário e não dá conta de
metade do resto; escrever a feira de sábado como um dia do mês obriga a corrigir
à mão todo mês, que é o mesmo que não ter fixo nenhum.

As regras vivem em [`src/lib/repeticao.ts`](src/lib/repeticao.ts), como função
pura. Não há "a cada N dias" de propósito: ela precisa de uma data-âncora, e uma
âncora que ninguém vê é fonte de surpresa. Dia útil é de segunda a sexta,
**sem feriado** — uma tabela de feriados nacionais, estaduais e municipais é um
problema que não acaba, e errar por excesso de zelo seria pior do que a regra
simples e anunciada.

O campo `dia` continua no banco como **recuo**: um fixo cadastrado antes de
existirem regras, ou com uma regra que não dá para entender, cai nele e segue
funcionando. Um fixo que some da previsão por causa de um texto torto é pior do
que um caindo no dia errado, que se vê e se conserta. "Preencher previsão até dezembro" escreve esses
valores nos dias que ainda não chegaram, sem mexer no passado e sem repetir o
que já está lançado. Um fixo marcado para o dia 31 cai no dia 30 em mês de 30
dias — que é justamente o que a planilha errava.

Lançamento previsto entra na conta igual a qualquer outro (é o que a planilha
fazia ao já trazer outubro, novembro e dezembro preenchidos), e aparece
marcado como "previsto". Quando acontece de verdade, um toque em **Aconteceu**
confirma o valor.

## Lançar sem abrir o app

`POST /api/lancar?valor=39&categoria=mercado`, com o código de acesso no
cabeçalho `x-codigo` —
sem tipo é gasto do dia a dia, sem data é hoje. A resposta traz o saldo do dia já
calculado, para a notificação do atalho dizer o que aconteceu sem abrir nada. O
mesmo vale em corpo JSON, `{"valor":"38,50"}`, para quem montou o atalho assim.

É a porta que o app Atalhos do iPhone usa, e o disparo principal é a voz:
*"E aí Siri, Lançar gasto"*, ela pergunta quanto, você fala, ela responde com o saldo.
O nome do atalho é a frase, e por isso ele tem duas palavras: nome de uma
palavra só, ainda mais sendo verbo comum, a Siri ouve como o começo de uma frase
e sai procurando na internet. O passo a passo mora **dentro do app**, em Ajustes → Atalho
do iPhone, com o endereço já preenchido e botão de copiar em cada palavra que
precisa ser digitada sem erro — um guia num arquivo do repositório é o mesmo que
nenhum guia para quem nunca vai abrir o GitHub. A mesma coisa em texto está em
[`docs/ATALHO-DO-IPHONE.md`](docs/ATALHO-DO-IPHONE.md).

O que um **app** não faz no iPhone, e nenhum app de finanças faz: ler os seus
pagamentos por Apple Pay, as notificações do banco ou o Pix que caiu. A Apple
não expõe isso a app nenhum. O app **Atalhos**, que é da própria Apple, faz uma
parte: a automação "Carteira / Transação" (iOS 17+) roda um atalho logo depois de
cada pagamento por Apple Pay, entregando o valor e o estabelecimento. A tela do
atalho tem o passo a passo "Depois do Apple Pay": o iPhone pergunta a categoria
(uma lista de um toque) e chama esta mesma porta com `valor`, `categoria` e
`nota` (o nome da loja). Duas ressalvas, ditas na tela: os bancos brasileiros nem
sempre mandam o valor (vazio → "Faltou o valor", nada é lançado), e a Apple tem
relatos de a automação falhar de vez em quando. Pix e cartão de plástico não
disparam. O atalho não adivinha o que foi comprado — ele encurta a distância
entre gastar e anotar. Quem já classificou uma loja uma vez não classifica de novo:
sem `categoria` no pedido, a porta procura nos lançamentos da própria pessoa a
categoria que aquela `nota` já teve (mesmo tipo; o mais repetido ganha, no empate o
mais recente), então a próxima compra ali já nasce categorizada.

A notificação do Nubank (`texto=`) também serve de gatilho para crédito, débito e
NuPay: "Compra de R$ 17,00 em ACADEMIA CEMI" e "R$ 53,58 no débito com NuPay APROVADO
em KeetaBR." dão o valor e a loja (`nota`). Sem `tipo`, o app classifica a notificação
(`classificarNotificacao`): compra vira gasto do dia, "Recebemos sua transferência"
vira entrada, e o resto não é lançado — por isso o filtro do atalho pode ser só
"Mensagem contém R$". O mesmo valor lançado por notificação no mesmo dia, nos últimos
3 minutos, não se repete. Dois cuidados de contabilidade que a porta e o app compartilham:

- **Previsto confirmado, não duplicado.** Uma entrada ou saída nova que bate com um
  previsto de fixo (mesmo tipo, até 7 dias de diferença, valor até 25% de diferença)
  confirma o previsto com o valor e o dia reais, em vez de somar-se a ele. Vale no
  app (`loja.salvarLancamento`) e na porta (`/api/lancar`); a lógica é
  `lib/conciliar.ts`.
- **A estimativa do diário (os R$ 60) só conta dos dias que vêm.** Hoje e os dias
  passados valem só o que foi lançado, e um gasto real num dia substitui a estimativa
  dele (`previstosSubstituidos`, em `lib/calculo.ts`). Assim o "Saldo agora" não
  desconta, à meia-noite, um gasto que ainda não aconteceu; amanhã em diante a
  estimativa continua no saldo e na projeção do mês.

- **Compra no crédito vai para a fatura, não para o saldo.** `Lancamento.credito`
  (marcado em "No crédito", nos botões do Gastei, ou pela palavra "crédito" na
  notificação do banco) tira a compra do "Saldo agora" e do gasto do dia. O app
  agrupa as compras por fatura (`lib/fatura.ts`: dia de fechamento e vencimento em
  Ajustes `cartao`; compra no dia do fechamento já é da fatura seguinte) e mantém
  uma saída prevista `fatura-AAAA-MM` no vencimento, com o total, que aparece em "O
  que vem" e entra na projeção do mês. Tela `/fatura`; "Paguei a fatura" escreve a
  saída real, no dia do pagamento.

Todo erro da porta volta também em `recado`, que é o que a notificação do atalho
mostra.

Três decisões que essa porta carrega:

- **O código vai no cabeçalho, nunca no endereço.** Endereço fica gravado em
  registro de servidor e em histórico de navegador, e esse código é a chave do
  dinheiro de alguém. O valor, sim, pode ir no endereço: são segredos de
  tamanhos diferentes, e é essa diferença que deixa o atalho ter quatro ajustes
  em vez de sete — montar o corpo JSON dentro do app Atalhos é o passo em que
  todo mundo trava. `camposDoEndereco` lê valor, tipo, data e nota da busca, e
  **nunca** o código, nem quando alguém o escreve lá.
- **"Hoje" é o dia no fuso de quem usa, não no do servidor.** A Vercel roda em
  UTC; sem isso um gasto lançado às dez da noite em São Paulo nasceria no dia
  seguinte, e o saldo do dia sairia errado bem na hora em que mais se olha para
  ele.
- **A categoria vai pelo nome falado, e quem traduz é o servidor.** "mercado",
  "conta de luz", "saude" sem acento: a busca vai afrouxando — igual, começa
  com, primeira palavra, contém — porque ditado não bate letra por letra. Uma
  categoria que não casa **não derruba o lançamento**: o valor entra sem
  categoria e a notificação avisa, porque perder o gasto por causa de uma
  palavra ouvida errada desfaria o que o atalho veio resolver.
- **Um tipo que não existe é recusado, não adivinhado.** Silenciar o erro
  colocaria dinheiro na coluna errada sem ninguém ficar sabendo.
- **O valor ditado é lido como fala, e o ambíguo é recusado.** A leitura antiga
  apagava tudo o que não fosse dígito, e por voz isso mordia: *"38 reais e 50"*
  virava **R$ 3.850,00** — dez vezes o valor, calado, dentro do saldo. Hoje as
  formas faladas que só têm uma leitura são entendidas ("38 reais e 50 centavos"
  só pode ser R$ 38,50) e o resto é recusado com uma frase que ensina a falar.
  "38 e 50" fica de fora de propósito: pode ser um valor, podem ser dois.

A leitura do pedido é pura e vive em [`src/lib/atalho.ts`](src/lib/atalho.ts),
separada do banco, para caber em teste.

## Sincronizar entre o iPhone e o computador

O app tem o ano inteiro dentro do aparelho e faz as contas ali mesmo — por isso
abre instantâneo, e abre sem internet. De tempos em tempos ele manda ao servidor
o que mudou aqui e recebe o que mudou lá.

Duas regras governam tudo ([`src/app/api/sync/route.ts`](src/app/api/sync/route.ts)):

1. **Quem escreveu por último ganha.** Cada linha carrega o relógio de quem a
   escreveu; uma alteração mais velha nunca sobrescreve uma mais nova, mesmo
   chegando depois — que é o que acontece quando o celular passa o dia sem sinal
   e sobe tudo à noite.
2. **Apagar é marcar a data, nunca sumir com a linha.** Uma linha que some não
   tem como ser levada ao outro aparelho, e voltaria do túmulo na sincronização
   seguinte.

O "desde quando" é o relógio do **servidor**, não o do celular: um aparelho
adiantado que mandasse o próprio relógio esconderia de si mesmo tudo o que o
outro escreveu no meio.

Sem internet, o que você escreve fica numa fila **gravada no aparelho** — junto
com o dado, e não só na memória. Foi um erro que este código já teve: um
lançamento feito no metrô, com o app fechado antes de o sinal voltar, ficava
para sempre só naquele celular. Na abertura, o app ainda refaz a fila a partir
dos próprios dados (tudo que mudou depois da última sincronização), de modo que
nem uma gravação perdida deixa algo para trás.

## Abrir rápido

Abrir o app não pode esperar pelo servidor, que no plano gratuito dorme quando
ninguém usa e leva alguns segundos para acordar (o banco também). Três coisas
cuidam disso:

- **Abrir a tela do dono não consulta o banco.** A sessão dele se resolve só
  pela assinatura do cookie; para os convidados, a mesma consulta que confere
  que a conta existe já traz o nome (uma ida ao banco, e não duas).
- **O service worker espera o servidor por no máximo 1,5 s.** Passou disso, abre
  a cópia da última visita, e a resposta nova, quando chega, renova a cópia e o
  app se atualiza sozinho (ver "versão" mais acima). Com o servidor acordado, a
  resposta chega antes e nada muda. Testado com um servidor artificialmente
  lento: 5 s de atraso viram ~1,6 s até a tela abrir.
- **A tela Hoje mostra um esqueleto** até os dados do aparelho entrarem, em vez
  de piscar "R$ 0" e a grade genérica de valores.

A cópia guardada é de uma pessoa só: a tela de entrada apaga as páginas
guardadas (os arquivos do app ficam), para quem entrar depois nunca receber a
cópia da conta anterior.

## Amigos com conta própria

O app tem um dono (o BP) e pode ter convidados. Cada pessoa tem a própria conta,
que começa vazia; ninguém vê a de ninguém, nem o dono a dos amigos.

- **Convidar:** Ajustes → Pessoas → nome → Convidar. Sai um link de convite,
  para mandar pelo WhatsApp. Ele vale sete dias e uma vez só; abrir o link não o
  gasta (a prévia que o WhatsApp monta abre o link sozinha) — só o toque em
  "Criar meu acesso".
- **O código do amigo** é gerado pelo app (três palavras e quatro números,
  `pera-azul-trem-4821`) e aparece uma vez, na tela de quem aceitou. O banco
  guarda só a impressão dele (HMAC com o `AUTH_SECRET`), então ninguém — nem o
  dono olhando o banco — descobre o código de alguém. Perdeu? Ajustes → "Gerar
  um novo código", ou o dono manda um convite novo.
- **Remover** alguém apaga a conta e tudo o que ela lançou, e derruba na hora
  as sessões abertas e o atalho da Siri dessa pessoa.
- O dono continua entrando com o `CODIGO_DE_ACESSO` da Vercel, como sempre.

Por dentro ([`src/lib/pessoas.ts`](src/lib/pessoas.ts), [`src/lib/auth.ts`](src/lib/auth.ts)):
cada lançamento, fixo e ajuste leva um `usuarioId`, e esse id vem **só** da
sessão assinada — nunca do corpo do pedido. Toda leitura do sync filtra por
ele; toda escrita o grava, e uma atualização só pega linha que já é de quem
pede, de modo que um id alheio mandado de propósito é ignorado, e não
sobrescrito. No aparelho, os dados de cada pessoa ficam em chaves separadas do
`localStorage`, para dois logins no mesmo celular não se misturarem.

## Detalhes de iPhone que o código resolve

**O app se atualiza sozinho.** Um app da tela de início no iPhone fica
congelado em segundo plano e, ao voltar, retoma a página antiga sem recarregar
— podia passar dias numa versão velha depois de uma atualização publicada. Cada
build carrega uma etiqueta de versão (o commit, via `NEXT_PUBLIC_VERSAO` em
`next.config.ts`), o aparelho a manda no `/api/sync` e o servidor devolve a
dele. Diferentes, o aparelho se recarrega — mas só num momento que não custa
nada: nunca com uma folha aberta nem com o dedo num campo, e uma vez só por
versão, para não entrar em laço. Os aparelhos de antes deste mecanismo não
mandam etiqueta nenhuma; para eles o servidor responde 401, e essa versão
antiga já sabia reagir a 401 indo para a página de entrada — que, com a sessão
válida, devolve para o app, agora novo. Nada da fila se perde no caminho.

- O valor do lançamento tem **teclado próprio**, porque o do iPhone não tem a
  tecla de mais. De quebra ele não come metade da tela, não dá zoom ao focar e
  não tem tecla de letra para errar.
- Os campos de dinheiro que restam **não** são `type="number"`: no teclado em
  português a tecla decimal é a vírgula, e um campo numérico descarta o que se
  digita com ela — "52,5" viraria vazio. São campos de texto com `inputMode`.
- `<meta name="apple-mobile-web-app-capable" content="yes">` é declarado à mão,
  e esta linha é a que faz o ícone da tela de início abrir sem a barra do
  Safari. O Next emitia essa etiqueta sozinho a partir de `appleWebApp.capable`;
  da versão 15 em diante ele emite só `mobile-web-app-capable`, o nome
  padronizado — que o iOS não conhece. A etiqueta sumiu sem ninguém mexer em
  nada, e o sintoma é traiçoeiro: o app instala, ganha ícone, abre em janela
  própria e ainda assim tem a barra do navegador em cima. O manifesto declara
  `display: "standalone"`, que em tese bastaria; no iPhone, não bastou.
  `src/app/layout.test.ts` segura a etiqueta no lugar, porque a falta dela não
  quebra build nenhum e só se sente num aparelho de verdade.
- O manifesto declara `scope: "/"`, para o iPhone não tratar como "fora do app"
  um endereço que não seja o de abertura.
- O app percebe quando está sendo aberto **no navegador** em vez de pelo ícone,
  e diz isso num cartão — com o detalhe que ninguém adivinha: o iPhone tira uma
  cópia do manifesto e das etiquetas na hora de instalar, então um ícone antigo
  carrega os ajustes antigos até ser apagado e refeito.
- Campos com 17 px, para o Safari não dar zoom ao focar. `touch-action:
  manipulation` nos botões, sem atraso de duplo toque.
- Áreas seguras respeitadas: entalhe, laterais e a faixa do gesto.
- O conteúdo é montado no aparelho, nunca no servidor. Além de os dados
  morarem aqui, "hoje" no servidor é o dia em UTC e no seu iPhone é o dia em
  Brasília: entre nove da noite e a meia-noite os dois discordam, e o React
  apagava a tela ao achar 15 onde tinha escrito 14.
- A versão nova entra na abertura seguinte; o app nunca recarrega a página
  sozinho, para não levar junto um lançamento em digitação.
- Botão **Lançar** numa barra opaca, e não um botão redondo flutuando: o
  redondo pousava justamente sobre a coluna do saldo.

## Cores

O fundo é cinza frio e os cartões são brancos de verdade, com sombra. O arranjo
anterior — papel bege e cartão quase da mesma cor, separados por um fiozinho —
deixava tudo com cara de documento velho, e nada parecia um cartão. Em cada tela
há um cartão preto, e um só: o número que a tela existe para mostrar.

A serifa titula, a sans conta — e **nenhum número de dinheiro é serifado**. Numa
coluna a gente compara valores pela forma dos dígitos, e a serifa tira a
regularidade que essa comparação usa.

A paleta passou pelo validador de daltonismo e de contraste contra as duas
superfícies do app, a clara e a escura. Verde e vermelho nunca carregam
sentido sozinhos: entrada vem com "+", saída com "−", e cada coluna tem título —
quem não distingue as duas cores continua lendo a tela.

O gráfico do ano é uma série só, então não tem legenda: o título diz o que a
linha é, o zero está marcado no eixo, e o trecho que cai abaixo dele muda de
cor. A tabela dos doze meses logo abaixo é o mesmo dado em números.

## Como o código está organizado

    src/lib/calculo.ts       o motor: o saldo, o rodapé do mês, a previsão
    src/lib/planilha.ts      .xlsx → lançamentos (roda no navegador)
    src/lib/dinheiro.ts      centavos, vírgula decimal, "195+15+83"
    src/lib/calculadora.ts   o que o teclado do app digita → conta e parcelas
    src/lib/datas.ts         dia de caderno: texto, sem fuso
    src/lib/atalho.ts        o que o atalho do iPhone manda → lançamentos
    src/lib/atalhos.ts       os atalhos com nome (Ajustes)
    src/lib/valores-rapidos.ts  os botões de valor da tela Hoje, a partir dos seus gastos
    src/lib/busca.ts         buscar por nota/categoria; a categoria que a nota levou
    src/lib/backup.ts        ler de volta o backup JSON que o app baixou
    src/lib/saldo-no-servidor.ts  a conta da tela, para a Siri responder o mesmo
    src/lib/loja.ts          o estado no aparelho, a fila e a sincronização
    src/lib/auth.ts          a porta: um código, um cookie assinado
    src/app/api/sync         o único endereço que o app chama
    src/app/(app)/           uma tela por pasta: hoje, mês, ano, fixos, ajustes, atalho
    src/componentes/         as peças, o teclado e as folhas

Todo dinheiro é inteiro em centavos (`valorCents`), e sempre múltiplo de 100.
Nunca `Float`: a planilha guardava 87,36866667 numa célula de média, e aqui a
conta fecha.

**O app não trabalha com centavos.** Não é só exibição: o valor é arredondado ao
entrar — em `loja.salvarLancamento`, `loja.salvarFixo` e na porta do atalho —
de modo que a soma das partes sempre bate com o total. Esconder os centavos e
continuar guardando-os daria um rodapé fechando um real fora do que a coluna
mostra, que é o tipo de diferença que custa meia hora de procura. A unidade
guardada continua sendo o centavo, e não o real, porque é ela que o banco tem e
mudá-la não deixaria nada mais simples.

Os lançamentos que vieram da planilha com centavos são arredondados de uma vez,
por **Ajustes → Centavos que sobraram** — uma seção que só existe enquanto
houver o que arrumar e some depois. O backup é baixado antes da alteração, não
oferecido depois: quem clicou num botão que diz "não tem volta" já decidiu.

## O limite de publicações da Vercel

No plano gratuito (Hobby), a Vercel aceita cerca de 100 publicações a cada 24
horas, contadas por conta. Este repositório está ligado a vários projetos da
Vercel, e cada envio ao GitHub dispara uma publicação em **cada um** deles — um
dia de muitas mudanças esgota o limite, e a Vercel passa a responder
"Deployment rate limited". Nada se perde: o código fica no GitHub, e a próxima
publicação, depois que a janela de 24 horas libera espaço, leva tudo junto.

## Rodar no computador

```sh
npm install
cp .env.example .env     # ajuste DATABASE_URL, AUTH_SECRET e CODIGO_DE_ACESSO
npx prisma migrate deploy
npm run dev              # http://localhost:3000
```

| comando | o que faz |
|---|---|
| `npm test` | o motor de cálculo e a leitura da planilha |
| `npm run typecheck` | TypeScript strict, sem emitir |
| `npm run build` | build de produção |
| `npm run vercel-build` | o que a Vercel roda: migra o banco **só em produção**, depois compila |

A migração usa a conexão sem intermediário quando existe uma (`DATABASE_URL_UNPOOLED`,
que o Neon entrega no mesmo snippet). A conexão do dia a dia passa por um
pgbouncer, que aguenta muitos acessos curtos mas recusa os comandos de sessão
que criar e alterar tabela exige — e o erro que aparece não diz isso. Num
Postgres comum, sem essa segunda variável, tudo corre pela conexão única.

Os ícones em `public/` são gerados por `python3 scripts/gerar-icones.py` (pede
`pillow`). Já estão versionados; só rode de novo se mudar o desenho.
- **Mês mais limpo** — sem a vista de calendário. Com o cartão, a coluna do dia a dia chama-se **Crédito** (também no "+ Crédito" do Hoje e na aba do lançamento), e tocar na coluna Entra, Débito/Pix ou Crédito de um dia abre o lançamento já naquele tipo. O cabeçalho é em preto, e uma faixa opaca cobre a área do relógio. Enquanto se rola a tabela, a barra de baixo some (o Total e a Fatura descem junto, pela variável `--barra`) e volta no topo ou no fim da página. O rodapé: **Salário** (o dinheiro seu), **Gasto total** (débito/Pix + crédito, sem o pagamento da fatura e sem o que foi investido), **Média por dia** (crédito + débito do dia a dia, sobre os dias do mês) e **Investido** com a porcentagem do salário ao lado.
- **Lançar em duas etapas** — primeiro a coluna e o valor, e já dá para lançar; "Detalhes →" leva à categoria, observação, dia, parcelas e marcações, e "← Valor" volta sem perder nada. Editar abre direto nos detalhes. Com o cartão, a compra do "Crédito" é sempre no cartão; o Gastei segue o pagamento padrão de Ajustes.
- **Sem a aba Hoje** — a barra de baixo é Mês · Crédito · Totais · Mais, e a raiz (`/`) leva ao Mês. O "Para começar" de uma conta nova foi para o topo do Mês (`componentes/primeiro-uso.tsx`); o resumo de sobra saiu a pedido. Os valores rápidos do antigo "Gastei" e os atalhos com nome estão na primeira etapa do Lançar: um toque preenche, e o "Lançar" grava. O "E se eu comprar…?" continua na aba Crédito.
- **Barra de cima do Mês** — no celular a tabela ocupa a largura toda. Quando o cabeçalho gruda no topo, um bloco branco atrás dele (pseudo-elemento `before:`) pinta a área do relógio, e o topo vira uma barra branca só, da borda da tela até a linha dos nomes das colunas. Antes do cabeçalho grudar, a área do relógio fica na cor do fundo.
- **Nada passa por baixo do relógio** — no iPhone com iOS 26, o conteúdo que rolava para baixo da faixa do relógio aparecia ali borrado, por cima de qualquer faixa que o app pintasse. No celular a página agora rola dentro de uma caixa (`#rolagem`, na casca) que começa logo abaixo do relógio; a faixa fica na cor do fundo, sólida. A barra que some no Mês e as folhas (que travam a rolagem) usam essa caixa, e trocar de tela volta ao topo dela.
- **Cabeçalho abaixo do desfoque** — o iOS 26 ainda desfoca uma faixa logo abaixo do relógio, por cima do que estiver ali. Preso, o cabeçalho da tabela fica 32 px mais abaixo (`top-8`), com um bloco branco atrás: o desfoque cai no branco, e os nomes das colunas ficam nítidos.
- **Tocar num valor abre o registro** — no Mês, tocar num valor já lançado abre aquele lançamento para editar; se a célula soma mais de um, aparece uma lista curta para escolher (e "+ Novo neste dia"). Célula vazia continua lançando um novo naquele tipo. A divisão por célula é a mesma do cálculo (`daColuna`).
- **Tabela do Mês em dois estilos** — Ajustes → Geral → "Tabela do Mês": **Faixas** (padrão; um dia sim, um não, num cinza claro, com divisões finas entre colunas) ou **Grade** (linhas finas entre todos os dias e colunas, como planilha). O estilo vai como `data-estilo` na tabela e o CSS está em `globals.css`; com divisões, os números se afastam da linha da direita.
- **Parcelado pelo total** — no lançamento parcelado (e no "E se eu comprar…?") o valor digitado é o **total** da compra: R$ 136 em 10x vira seis parcelas de R$ 14 e quatro de R$ 13, somando exatamente R$ 136 (`dividirEmParcelas`, em reais inteiros). Antes o valor digitado era tratado como o de cada parcela.
- **Sem barra fixa embaixo** — as abas (Mês · Crédito · Totais · Mais) moram no fim de cada página, no celular, e só aparecem quando se rola até lá. No Mês, a linha da **Fatura** gruda no fim da tela e fica mais alta por baixo, cobrindo a faixa do gesto do iPhone (não sobra faixa cinza); o **Total** gruda logo acima dela, ou sozinho no fim quando não há cartão. A barra que sumia ao rolar (`--barra`) saiu.
- **Categoria nova no lançamento** — em Detalhes, "Para onde foi" tem um "+ Nova": digita o nome, ela é criada naquela coluna e já fica escolhida (se já existir noutra coluna, passa a valer nesta também). Renomear e apagar continuam em Ajustes → Categorias.
- **Visual novo** — fundo cinza com toque rosado e botões principais em bordô (só botões, nunca números, para não confundir com o vermelho do Débito/Pix); Crédito em azul-tinta na tabela; o dia de hoje é uma faixa azul-clara com traço na esquerda; régua dupla acima do Total; uma só fonte (Hanken Grotesk, números alinhados); cabeçalhos sem caixa alta; cantos menores e quase sem sombra.
- **Crédito, Totais e Mais revisados** — no Crédito, a fatura aberta fica num cartão claro (só o botão é bordô), as compras aparecem em azul e com o nome da categoria quando não há nota, e a escolha "Compras novas começam no" mora só em Ajustes → Lançar. Nos Totais, a coluna Diário se chama Crédito quando há cartão, as barras levam a cor da coluna e cada linha diz "1 compra"/"3 entradas". O Mais virou uma lista única, com descrições curtas e ícone próprio para os Impostos. As frases pequenas acima dos títulos saíram de todas as telas.
- **Usabilidade** — as telas de dentro do Mais (e as de dentro de Ajustes) têm um "‹ Mais" / "‹ Ajustes" no topo, porque no iPhone, com o app na tela inicial, não existe o voltar do navegador. No Mês, quando o "+ Lançar" de cima sai da tela, aparece um igual na linha fixa da Fatura (sem cartão, um "+" na linha do Total), sem cobrir nenhum valor. Nos Totais, o que não tem categoria aparece numa linha "Sem categoria" que leva a Classificar. O Buscar mostra os últimos lançamentos antes de digitar. Fixos vazio tem o botão dentro do aviso. A etiqueta "previsto" saiu da caixa alta.
- **Revisão do app todo** — valores nunca quebram de linha (nota longa é cortada com "…"); limite estourado diz "R$ X acima do limite"; Totais mostra "<1%" em vez de "0%"; Mês vazio mostra só o "Para começar"; "Conferir agora" virou botão secundário (só o Lançar é bordô no topo do Mês); a tela do Ano usa os mesmos nomes do resto (Saídas, Crédito), sem caixa alta, com meses parados em branco e o ano uma vez só no título; dia da semana maior e linhas do Mês com 44 px para tocar; textos de Ajustes e Impostos mais curtos; campos vazios com "R$" ou "ex.: 25" em vez de números que pareciam preenchidos.
- **Revisão de usabilidade** — a tabela do Mês diz o mês no cabeçalho fixo (antes, ao abrir rolado até hoje, não se via de que mês eram os dias); os atalhos de valor do Lançar ganharam o rótulo "Valores que você mais usa"; o botão diz o tipo ("Lançar crédito em 22/12"); "Rolar" virou "Roda" e "← Valor" virou "Mudar valor"; o "+ Lançar" do rodapé saiu de perto da palavra "Fatura"; o aviso de apagado diz o valor ("Apagado: R$ 40 no crédito"); a coluna do saldo se chama "Conta" em todo lugar, e "Entra" virou "Entradas".
- **Lançar cabe na tela** — a folha de lançar não rola mais no iPhone: o valor e o "Digitar | Roda" dividem uma linha, as teclas se ajustam à altura da tela, as explicações dos tipos cabem numa linha, e a folha usa a altura toda abaixo da barra de status. Em telas baixas (iPhone SE) a explicação e o rótulo dos valores somem para caber o teclado inteiro.
