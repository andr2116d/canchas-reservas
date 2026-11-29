-- CreateTable
CREATE TABLE "cancelacion_de_reserva" (
    "reserva_id" INTEGER NOT NULL,
    "cancelada_en" TIMESTAMPTZ(3) NOT NULL,
    "cancelada_por_id" INTEGER NOT NULL,
    "minutos_de_anticipacion" INTEGER NOT NULL,
    "desde_horas" SMALLINT NOT NULL,
    "porcentaje" SMALLINT NOT NULL,
    "pagado" DECIMAL(14,2) NOT NULL,
    "devolucion_en_dinero" DECIMAL(14,2) NOT NULL,
    "devolucion_en_credito" DECIMAL(14,2) NOT NULL,
    "retenido" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "cancelacion_de_reserva_pkey" PRIMARY KEY ("reserva_id")
);

-- CreateIndex
CREATE INDEX "cancelacion_de_reserva_cancelada_por_id_idx" ON "cancelacion_de_reserva"("cancelada_por_id");

-- AddForeignKey
ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_cancelada_por_id_fkey" FOREIGN KEY ("cancelada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Montos sin signo, porcentaje y rango válidos, y lo pagado repartido entero: lo devuelto en
-- dinero, lo acreditado y lo retenido suman lo pagado. No se devuelve en dinero y en crédito a la vez.
ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_montos_validos" CHECK (
  "pagado" >= 0 AND "devolucion_en_dinero" >= 0 AND "devolucion_en_credito" >= 0 AND "retenido" >= 0
  AND "porcentaje" BETWEEN 0 AND 100
  AND "desde_horas" BETWEEN 0 AND 720
  AND "minutos_de_anticipacion" >= 0
  AND NOT ("devolucion_en_dinero" > 0 AND "devolucion_en_credito" > 0)
  AND "devolucion_en_dinero" + "devolucion_en_credito" + "retenido" = "pagado"
);

-- Una cancelación es parte del registro de la reserva: no se edita ni se borra.
CREATE FUNCTION impedir_cambiar_cancelacion_de_reserva() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Una cancelación no se edita ni se borra.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER cancelacion_de_reserva_no_cambia
  BEFORE UPDATE OR DELETE ON "cancelacion_de_reserva"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_cancelacion_de_reserva();
