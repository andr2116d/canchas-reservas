-- CreateTable
CREATE TABLE "tope_de_turnos" (
    "id" SERIAL NOT NULL,
    "turnos" SMALLINT NOT NULL,
    "guardado_por_id" INTEGER NOT NULL,
    "guardado_en" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tope_de_turnos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tope_de_turnos_guardado_en_idx" ON "tope_de_turnos"("guardado_en");

-- AddForeignKey
ALTER TABLE "tope_de_turnos" ADD CONSTRAINT "tope_de_turnos_guardado_por_id_fkey" FOREIGN KEY ("guardado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- El tope es un número entero de turnos seguidos: de 1 a 24 (en un día no caben más).
ALTER TABLE "tope_de_turnos" ADD CONSTRAINT "tope_de_turnos_turnos_check" CHECK ("turnos" BETWEEN 1 AND 24);

-- Cada guardado es una versión: las anteriores se conservan para el historial.
CREATE FUNCTION impedir_cambiar_tope_de_turnos() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Las versiones del tope de turnos no se editan ni se borran.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tope_de_turnos_solo_se_agregan
  BEFORE UPDATE OR DELETE ON "tope_de_turnos"
  FOR EACH ROW EXECUTE FUNCTION impedir_cambiar_tope_de_turnos();

-- Quien está eligiendo turnos se entera al momento de un tope nuevo.
CREATE TRIGGER tope_de_turnos_avisa_disponibilidad
  AFTER INSERT ON "tope_de_turnos"
  FOR EACH STATEMENT EXECUTE FUNCTION avisar_cambio_de_disponibilidad();
