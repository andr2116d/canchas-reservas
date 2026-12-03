-- CreateTable
CREATE TABLE "desafio_usado" (
    "firma" TEXT NOT NULL,
    "vence_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "desafio_usado_pkey" PRIMARY KEY ("firma")
);

-- CreateIndex
CREATE INDEX "desafio_usado_vence_en_idx" ON "desafio_usado"("vence_en");
