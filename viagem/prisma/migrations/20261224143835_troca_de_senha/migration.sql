-- AlterTable
ALTER TABLE "Pessoa" ADD COLUMN     "senhaPedidaEm" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TrocaDeSenha" (
    "id" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "criadoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrocaDeSenha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TrocaDeSenha_tokenHash_key" ON "TrocaDeSenha"("tokenHash");

-- CreateIndex
CREATE INDEX "TrocaDeSenha_pessoaId_idx" ON "TrocaDeSenha"("pessoaId");

-- AddForeignKey
ALTER TABLE "TrocaDeSenha" ADD CONSTRAINT "TrocaDeSenha_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
