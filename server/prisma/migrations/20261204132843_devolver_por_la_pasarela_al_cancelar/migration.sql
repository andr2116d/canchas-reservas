-- AlterEnum
ALTER TYPE "motivo_de_devolucion_en_linea" ADD VALUE 'cancelacion';

-- AlterTable
ALTER TABLE "cancelacion_de_reserva" ADD COLUMN     "devolucion_por_la_pasarela" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- Lo pagado se reparte entero: lo devuelto por la pasarela también suma, y nunca es negativo.
ALTER TABLE "cancelacion_de_reserva" DROP CONSTRAINT "cancelacion_de_reserva_montos_validos";
ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_montos_validos" CHECK (
  "pagado" >= 0 AND "devolucion_en_dinero" >= 0 AND "devolucion_en_credito" >= 0 AND "retenido" >= 0
  AND "devolucion_por_la_pasarela" >= 0
  AND "porcentaje" BETWEEN 0 AND 100
  AND "desde_horas" BETWEEN 0 AND 720
  AND "minutos_de_anticipacion" >= 0
  AND NOT ("devolucion_en_dinero" > 0 AND "devolucion_en_credito" > 0)
  AND "devolucion_en_dinero" + "devolucion_en_credito" + "devolucion_por_la_pasarela" + "retenido" = "pagado"
);
