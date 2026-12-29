-- AlterTable
ALTER TABLE "Viagem" ADD COLUMN "contaId" TEXT;

-- CreateIndex
CREATE INDEX "Viagem_contaId_idx" ON "Viagem"("contaId");
