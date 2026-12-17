# Racha

Um Splitwise caseiro: **as contas do grupo, divididas sem drama** — a viagem, a
casa, o casal, o rolê. Cada um com a sua conta (Google ou e-mail), todo mundo
vendo a mesma coisa, avisos no celular.

No ar em **https://racha-grupo.vercel.app** — projeto `racha` na conta Vercel
principal (peklerbruno-9555), com banco Neon gratuito ligado pela Vercel. A
Vercel publica sozinha a cada mudança na `main`. A pasta se chama `viagem/`
porque o app nasceu como o planejador da viagem do México; a primeira versão
(com as contas da viagem) continua em viagem-mexico.vercel.app, noutra conta.

## O que ele faz

**Grupos e amigos**
- Grupos de viagem (com datas), casa, casal ou outro, em qualquer moeda.
- Convite por link (WhatsApp, copiar, compartilhar). Dá para pôr nas contas
  quem ainda não tem conta; quando a pessoa abre o convite, escolhe "sou a Ana"
  e herda tudo que já estava no nome dela.
- **Amigos**: o saldo com cada pessoa somando todos os grupos, e a **despesa só
  entre vocês dois** (um grupo escondido da dupla, como a "despesa fora de
  grupo" do Splitwise).
- **No geral**: quanto te devem / quanto você deve, somando tudo.

**Despesas**
- Valor e descrição primeiro; a **categoria se adivinha pela descrição**
  ("Uber aeroporto" → transporte).
- "Pago por **você** e dividido **igualmente**": um ou vários pagadores;
  dividir igual, por valores, por porcentagem ou por cotas, com a conta de cada
  um ao vivo.
- Qualquer moeda, com o câmbio do dia guardado na despesa (sugerido pelo
  câmbio do grupo, que se busca de graça).
- **Foto do recibo**: fica anexada (só o grupo vê) e, com a chave do Gemini, é
  lida e preenche valor, moeda, data, lugar e categoria.
- **Repetir** toda semana, mês ou ano (aluguel, internet): o cron do dia lança.
- **Comentários** em cada despesa, **histórico** de edições ("valor R$ 150 →
  R$ 180"), **apagar com desfazer**.

**Acertar**
- **Saldos** de cada um e **quem paga quem** — simplificado (o menor número de
  Pix que zera todo mundo) ou par a par, com um toque.
- **Pix copia-e-cola** (BR Code do Banco Central) já com o valor, a partir da
  chave de quem recebe.
- **Lembrar**: aviso no celular de quem deve (no máximo um a cada 12 h) e a
  mensagem pronta para o WhatsApp, com o Pix.
- Registrar o acerto (Pix, dinheiro, cartão), com desfazer.

**O resto**
- **Atividade**: tudo que aconteceu nos seus grupos, com o efeito em você
  ("você deve R$ 40"), e o contador de novidades na aba.
- **Avisos no celular** (web push): despesa que te envolve, edição, comentário,
  acerto, lembrete, gente nova. Cada um recebe a própria parte no texto.
- **Gráficos**: por categoria (com a sua parte), por mês, quem pagou × quem
  consumiu.
- **Planilha** do grupo para Excel / Google Planilhas, e **importação do
  Splitwise** (o CSV de "Exportar como planilha"), com os saldos idênticos.
- **Sem internet**: as telas já vistas abrem do cache; despesa lançada sem
  sinal fica numa fila e sobe sozinha depois, sem duplicar.
- Instalável na tela de início, abre em tela cheia, modo escuro automático.

## Ajustes do app (só o dono)

O dono é a primeira conta criada (ou `DONO_EMAIL`). Na aba **Conta** ele liga,
sem mexer na Vercel:

- **Entrar com o Google** — cola o ID e a chave secreta de um cliente OAuth do
  Google Cloud. A tela mostra o passo a passo e o endereço de retorno exato
  (`<origem>/api/auth/google/retorno`). Quem entra pelo Google com o mesmo
  e-mail de uma conta antiga cai na conta antiga — é também o "esqueci a senha".
- **Leitura de recibo** — a chave gratuita do Gemini (aistudio.google.com).

Os dois ficam no banco, cifrados com o `AUTH_SECRET`. As variáveis
`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` e `GEMINI_API_KEY`, se existirem,
têm precedência.

## Como o código está organizado

    prisma/schema.prisma   o banco; as decisões explicadas no topo
    src/lib/contas.ts      a divisão — função pura, testada em contas.test.ts
    src/lib/despesas.ts    salvar despesa: regra única do formulário, da fila e do cron
    src/lib/grupos.ts      saldos do grupo e balanço de uma pessoa em todos os grupos
    src/lib/atividade.ts   o histórico e os avisos no celular
    src/lib/planilha.ts    CSV de saída e importação do Splitwise (testados)
    src/lib/recorrencia.ts datas das despesas que se repetem (testadas)
    src/lib/pix.ts         Pix copia-e-cola (testado contra o manual do BC)
    src/lib/google.ts      entrar com o Google (OAuth com PKCE, sem biblioteca)
    src/acoes/             as ações: grupos, despesas, acertos, conta
    src/app/(app)/         as telas com abas: Grupos, Amigos, Atividade, Conta, g/[id]/…
    src/app/api/           recibo, planilha, fila sem internet, Google, cron

Regras que atravessam tudo:

1. **Dinheiro é inteiro, em centavos**, e toda divisão usa o método do maior
   resto: R$ 100 entre três dá 33,34 + 33,33 + 33,33, nunca 99,99.
2. **A tela sugere, o servidor decide**: a prévia da divisão usa a mesma
   `dividir` que grava.
3. **Toda ação confere se quem pede é do grupo** (`exigirMembro`), e todo id
   que vem de formulário é procurado *dentro* do grupo. Recibo e planilha só
   saem para quem é do grupo.
4. **Tudo que muda saldo vira Atividade** — é o histórico e é o aviso.

## Rodar no computador

Precisa de um Postgres. Crie `viagem/.env`:

    DATABASE_URL="postgresql://usuario:senha@localhost:5432/racha"
    AUTH_SECRET="um-texto-longo-qualquer-para-desenvolvimento"
    CRON_SECRET="qualquer"
    # opcionais: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (avisos; npx web-push generate-vapid-keys)

e rode:

```sh
cd viagem
npm install
npx prisma migrate dev   # cria as tabelas
npm run dev              # http://localhost:3000
npm test                 # divisão, Pix, planilhas, recorrência, datas
npm run typecheck
```

Variáveis em produção: `DATABASE_URL` e `DATABASE_URL_UNPOOLED` (do Neon),
`AUTH_SECRET`, `CRON_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
`VAPID_SUBJECT`; opcionais `DONO_EMAIL`, `GEMINI_API_KEY`,
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `FUSO` (padrão São Paulo).
