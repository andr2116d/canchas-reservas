-- CreateTable
CREATE TABLE "devolucion_entregada" (
    "id" SERIAL NOT NULL,
    "reserva_id" INTEGER NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "metodo" "metodo_de_pago" NOT NULL,
    "numero_operacion" TEXT,
    "entregada_por_id" INTEGER NOT NULL,
    "entregada_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "devolucion_entregada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credito_habilitado" (
    "reserva_id" INTEGER NOT NULL,
    "titular_id" INTEGER NOT NULL,
    "monto" DECIMAL(14,2) NOT NULL,
    "habilitado_por_id" INTEGER NOT NULL,
    "habilitado_en" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "credito_habilitado_pkey" PRIMARY KEY ("reserva_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "devolucion_entregada_numero_operacion_key" ON "devolucion_entregada"("numero_operacion");

-- CreateIndex
CREATE INDEX "devolucion_entregada_reserva_id_idx" ON "devolucion_entregada"("reserva_id");

-- CreateIndex
CREATE INDEX "devolucion_entregada_entregada_por_id_entregada_en_idx" ON "devolucion_entregada"("entregada_por_id", "entregada_en");

-- CreateIndex
CREATE INDEX "credito_habilitado_titular_id_idx" ON "credito_habilitado"("titular_id");

-- AddForeignKey
ALTER TABLE "devolucion_entregada" ADD CONSTRAINT "devolucion_entregada_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "cancelacion_de_reserva"("reserva_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devolucion_entregada" ADD CONSTRAINT "devolucion_entregada_entregada_por_id_fkey" FOREIGN KEY ("entregada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_habilitado" ADD CONSTRAINT "credito_habilitado_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "cancelacion_de_reserva"("reserva_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_habilitado" ADD CONSTRAINT "credito_habilitado_titular_id_fkey" FOREIGN KEY ("titular_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credito_habilitado" ADD CONSTRAINT "credito_habilitado_habilitado_por_id_fkey" FOREIGN KEY ("habilitado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Una devolución es mayor que cero; con Yape o Plin lleva su número de operación, en efectivo no.
ALTER TABLE "devolucion_entregada" ADD CONSTRAINT "devolucion_entregada_monto_y_operacion" CHECK (
  "monto" > 0
  AND (
    ("metodo" = 'efectivo' AND "numero_operacion" IS NULL)
    OR ("metodo" <> 'efectivo' AND "numero_operacion" IS NOT NULL AND length("numero_operacion") > 0)
  )
);

ALTER TABLE "credito_habilitado" ADD CONSTRAINT "credito_habilitado_monto_positivo" CHECK ("monto" > 0);

-- Lo entregado no pasa lo que la cancelación devuelve en dinero.
CREATE FUNCTION exigir_devolucion_dentro_de_lo_pendiente() RETURNS trigger AS $$
DECLARE
  por_devolver NUMERIC;
  entregado NUMERIC;
BEGIN
  SELECT devolucion_en_dinero INTO por_devolver FROM "cancelacion_de_reserva" WHERE reserva_id = NEW.reserva_id;
  SELECT COALESCE(SUM(monto), 0) INTO entregado FROM "devolucion_entregada" WHERE reserva_id = NEW.reserva_id;
  IF entregado + NEW.monto > por_devolver THEN
    RAISE EXCEPTION 'La devolución pasa lo pendiente.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_entregada_dentro_de_lo_pendiente
  BEFORE INSERT ON "devolucion_entregada"
  FOR EACH ROW EXECUTE FUNCTION exigir_devolucion_dentro_de_lo_pendiente();

-- El crédito es el que calculó la cancelación y queda a favor del titular de la reserva.
CREATE FUNCTION exigir_credito_de_la_cancelacion() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "cancelacion_de_reserva" x JOIN "reserva" r ON r.id = x.reserva_id
    WHERE x.reserva_id = NEW.reserva_id AND x.devolucion_en_credito = NEW.monto AND r.titular_id = NEW.titular_id
  ) THEN
    RAISE EXCEPTION 'El crédito no coincide con la cancelación.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER credito_habilitado_de_la_cancelacion
  BEFORE INSERT ON "credito_habilitado"
  FOR EACH ROW EXECUTE FUNCTION exigir_credito_de_la_cancelacion();

-- Lo entregado o acreditado es parte del registro de la reserva: no se edita ni se borra.
CREATE FUNCTION impedir_cambiar_compensacion_entregada() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Una devolución o un crédito registrados no se editan ni se borran.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER devolucion_entregada_no_cambia
  BEFORE UPDATE OR DELETE ON "devolucion_entregada"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_compensacion_entregada();

CREATE TRIGGER credito_habilitado_no_cambia
  BEFORE UPDATE OR DELETE ON "credito_habilitado"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_compensacion_entregada();

-- El titular ve al momento que se registró su devolución o su crédito.
CREATE TRIGGER devolucion_entregada_se_anuncia_al_titular
  AFTER INSERT ON "devolucion_entregada"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();

CREATE TRIGGER credito_habilitado_se_anuncia_al_titular
  AFTER INSERT ON "credito_habilitado"
  FOR EACH ROW EXECUTE FUNCTION anunciar_cambio_al_titular();
