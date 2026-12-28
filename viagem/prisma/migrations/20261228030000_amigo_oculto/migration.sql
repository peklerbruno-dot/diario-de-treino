-- CreateTable
CREATE TABLE "AmigoOculto" (
    "id" TEXT NOT NULL,
    "grupoId" TEXT NOT NULL,
    "limite" TEXT NOT NULL DEFAULT '',
    "data" TEXT,
    "criadoPorId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AmigoOculto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParAmigoOculto" (
    "amigoOcultoId" TEXT NOT NULL,
    "membroId" TEXT NOT NULL,
    "tirou" TEXT NOT NULL,
    "vistoEm" TIMESTAMP(3),

    CONSTRAINT "ParAmigoOculto_pkey" PRIMARY KEY ("amigoOcultoId","membroId")
);

-- CreateIndex
CREATE UNIQUE INDEX "AmigoOculto_grupoId_key" ON "AmigoOculto"("grupoId");

-- AddForeignKey
ALTER TABLE "AmigoOculto" ADD CONSTRAINT "AmigoOculto_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "Viagem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParAmigoOculto" ADD CONSTRAINT "ParAmigoOculto_amigoOcultoId_fkey" FOREIGN KEY ("amigoOcultoId") REFERENCES "AmigoOculto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParAmigoOculto" ADD CONSTRAINT "ParAmigoOculto_membroId_fkey" FOREIGN KEY ("membroId") REFERENCES "Membro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

