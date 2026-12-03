-- AlterTable
ALTER TABLE "Tarefa" ADD COLUMN "repete" TEXT,
ADD COLUMN "conversaId" TEXT,
ADD COLUMN "origem" TEXT;

-- CreateTable
CREATE TABLE "EventoFeito" (
    "chave" TEXT NOT NULL,
    "feitoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoFeito_pkey" PRIMARY KEY ("chave")
);
