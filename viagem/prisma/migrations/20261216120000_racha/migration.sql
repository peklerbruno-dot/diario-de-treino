-- Racha: o app deixa de ser o planejador da viagem e vira só a divisão de contas.
-- O que é de conta fica (grupos, membros, despesas, acertos, avisos); lugares,
-- roteiro, documentos, votações e tarefas saem. Os dados que ficam são
-- ajustados no fim do arquivo.

-- DropForeignKey
ALTER TABLE "Documento" DROP CONSTRAINT "Documento_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "Enquete" DROP CONSTRAINT "Enquete_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "Importacao" DROP CONSTRAINT "Importacao_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "ItemRoteiro" DROP CONSTRAINT "ItemRoteiro_lugarId_fkey";

-- DropForeignKey
ALTER TABLE "ItemRoteiro" DROP CONSTRAINT "ItemRoteiro_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "Lugar" DROP CONSTRAINT "Lugar_adicionadoPorId_fkey";

-- DropForeignKey
ALTER TABLE "Lugar" DROP CONSTRAINT "Lugar_pastaId_fkey";

-- DropForeignKey
ALTER TABLE "Lugar" DROP CONSTRAINT "Lugar_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "OpcaoEnquete" DROP CONSTRAINT "OpcaoEnquete_enqueteId_fkey";

-- DropForeignKey
ALTER TABLE "Pasta" DROP CONSTRAINT "Pasta_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "Tarefa" DROP CONSTRAINT "Tarefa_responsavelId_fkey";

-- DropForeignKey
ALTER TABLE "Tarefa" DROP CONSTRAINT "Tarefa_viagemId_fkey";

-- DropForeignKey
ALTER TABLE "Voto" DROP CONSTRAINT "Voto_lugarId_fkey";

-- DropForeignKey
ALTER TABLE "Voto" DROP CONSTRAINT "Voto_membroId_fkey";

-- DropForeignKey
ALTER TABLE "VotoEnquete" DROP CONSTRAINT "VotoEnquete_enqueteId_fkey";

-- DropForeignKey
ALTER TABLE "VotoEnquete" DROP CONSTRAINT "VotoEnquete_membroId_fkey";

-- DropForeignKey
ALTER TABLE "VotoEnquete" DROP CONSTRAINT "VotoEnquete_opcaoId_fkey";

-- DropIndex
DROP INDEX "Pessoa_chaveDoAtalho_key";

-- AlterTable
ALTER TABLE "Despesa" ADD COLUMN     "atualizadoEm" TIMESTAMP(3),
ADD COLUMN     "recorrenciaId" TEXT;

-- AlterTable
ALTER TABLE "Membro" ALTER COLUMN "cor" SET DEFAULT '#0f766e';

-- AlterTable
ALTER TABLE "Pagamento" ADD COLUMN     "criadoPorId" TEXT,
ADD COLUMN     "metodo" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Pessoa" DROP COLUMN "chaveDoAtalho",
ADD COLUMN     "atividadeVistaEm" TIMESTAMP(3),
ADD COLUMN     "foto" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "googleId" TEXT,
ADD COLUMN     "pix" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "senha" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Viagem" DROP COLUMN "destino",
DROP COLUMN "orcamento",
ADD COLUMN     "arquivadoEm" TIMESTAMP(3),
ADD COLUMN     "simplificar" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "tipo" TEXT NOT NULL DEFAULT 'outro',
ALTER COLUMN "inicio" DROP NOT NULL,
ALTER COLUMN "fim" DROP NOT NULL;

-- DropTable
DROP TABLE "Documento";

-- DropTable
DROP TABLE "Enquete";

-- DropTable
DROP TABLE "Importacao";

-- DropTable
DROP TABLE "ItemRoteiro";

-- DropTable
DROP TABLE "Lugar";

-- DropTable
DROP TABLE "OpcaoEnquete";

-- DropTable
DROP TABLE "Pasta";

-- DropTable
DROP TABLE "Tarefa";

-- DropTable
DROP TABLE "Voto";

-- DropTable
DROP TABLE "VotoEnquete";

-- CreateTable
CREATE TABLE "Recibo" (
    "despesaId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "dados" BYTEA NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recibo_pkey" PRIMARY KEY ("despesaId")
);

-- CreateTable
CREATE TABLE "Comentario" (
    "id" TEXT NOT NULL,
    "despesaId" TEXT NOT NULL,
    "membroId" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "apagadoEm" TIMESTAMP(3),

    CONSTRAINT "Comentario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recorrencia" (
    "id" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    "moeda" TEXT NOT NULL,
    "frequencia" TEXT NOT NULL,
    "proxima" TEXT NOT NULL,
    "campos" JSONB NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recorrencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Atividade" (
    "id" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "autorId" TEXT,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "envolvidos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "efeitos" JSONB NOT NULL DEFAULT '{}',
    "despesaId" TEXT,
    "pagamentoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Atividade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Comentario_despesaId_idx" ON "Comentario"("despesaId");

-- CreateIndex
CREATE INDEX "Recorrencia_ativa_proxima_idx" ON "Recorrencia"("ativa", "proxima");

-- CreateIndex
CREATE INDEX "Atividade_grupoId_criadoEm_idx" ON "Atividade"("grupoId", "criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "Pessoa_googleId_key" ON "Pessoa"("googleId");

-- AddForeignKey
ALTER TABLE "Recibo" ADD CONSTRAINT "Recibo_despesaId_fkey" FOREIGN KEY ("despesaId") REFERENCES "Despesa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comentario" ADD CONSTRAINT "Comentario_despesaId_fkey" FOREIGN KEY ("despesaId") REFERENCES "Despesa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comentario" ADD CONSTRAINT "Comentario_membroId_fkey" FOREIGN KEY ("membroId") REFERENCES "Membro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recorrencia" ADD CONSTRAINT "Recorrencia_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Viagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Atividade" ADD CONSTRAINT "Atividade_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Viagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Atividade" ADD CONSTRAINT "Atividade_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Membro"("id") ON DELETE SET NULL ON UPDATE CASCADE;



-- ---------------------------------------------------------------------------
-- Dados
-- ---------------------------------------------------------------------------

-- 1. Os grupos que já existem nasceram como viagem.
UPDATE "Viagem" SET "tipo" = 'viagem';

-- 2. A chave Pix de quem tem conta vai para a conta.
UPDATE "Pessoa" p SET "pix" = m."pix"
FROM (
  SELECT DISTINCT ON ("pessoaId") "pessoaId", "pix" FROM "Membro"
  WHERE "pessoaId" IS NOT NULL AND "pix" <> '' ORDER BY "pessoaId", "criadoEm" DESC
) m
WHERE p."id" = m."pessoaId";

-- 3. O histórico começa com o que já foi lançado, para a aba Atividade não
--    nascer vazia num grupo cheio de contas.
INSERT INTO "Atividade" ("id", "grupoId", "autorId", "tipo", "texto", "envolvidos", "despesaId", "criadoEm")
SELECT 'hist-d-' || d."id", d."viagemId", d."criadoPorId", 'despesa_nova',
       COALESCE(split_part(m."nome", ' ', 1), 'Alguém') || ' lançou “' || d."descricao" || '”',
       ARRAY(SELECT DISTINCT x FROM (
         SELECT "membroId" AS x FROM "PagadorDespesa" WHERE "despesaId" = d."id"
         UNION SELECT "membroId" FROM "ParteDespesa" WHERE "despesaId" = d."id") s),
       d."id", d."criadoEm"
FROM "Despesa" d LEFT JOIN "Membro" m ON m."id" = d."criadoPorId"
WHERE d."apagadoEm" IS NULL;

INSERT INTO "Atividade" ("id", "grupoId", "autorId", "tipo", "texto", "envolvidos", "pagamentoId", "criadoEm")
SELECT 'hist-p-' || p."id", p."viagemId", NULL, 'acerto',
       split_part(de."nome", ' ', 1) || ' pagou ' || split_part(para."nome", ' ', 1),
       ARRAY[p."deId", p."paraId"], p."id", p."criadoEm"
FROM "Pagamento" p JOIN "Membro" de ON de."id" = p."deId" JOIN "Membro" para ON para."id" = p."paraId"
WHERE p."apagadoEm" IS NULL;
