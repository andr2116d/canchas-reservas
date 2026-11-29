CREATE TYPE "estado_de_cargo_por_material" AS ENUM ('sin_cargo', 'pendiente');
CREATE TYPE "decision_de_cargo_por_material" AS ENUM ('aceptado', 'rechazado');

CREATE TABLE "devolucion_de_material" (
  "reserva_id" INTEGER NOT NULL,
  "registrada_por_id" INTEGER NOT NULL,
  "registrada_en" TIMESTAMPTZ(3) NOT NULL,
  "total" DECIMAL(14,2) NOT NULL,
  "estado_del_cargo" "estado_de_cargo_por_material" NOT NULL,
  "decision_del_cargo" "decision_de_cargo_por_material",
  CONSTRAINT "devolucion_de_material_pkey" PRIMARY KEY ("reserva_id"),
  CONSTRAINT "devolucion_de_material_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "devolucion_de_material_registrada_por_id_fkey" FOREIGN KEY ("registrada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK (("total" = 0 AND "estado_del_cargo" = 'sin_cargo' AND "decision_del_cargo" IS NULL)
      OR ("total" > 0 AND "estado_del_cargo" = 'pendiente' AND "decision_del_cargo" IS NOT NULL))
);

CREATE TABLE "material_devuelto" (
  "reserva_id" INTEGER NOT NULL,
  "adicional_id" INTEGER NOT NULL,
  "nombre" TEXT NOT NULL,
  "cantidad_entregada" SMALLINT NOT NULL,
  "devueltas_en_buen_estado" SMALLINT NOT NULL,
  "unidades_con_cargo" SMALLINT NOT NULL,
  "precio_por_unidad" DECIMAL(14,2) NOT NULL,
  "subtotal" DECIMAL(14,2) NOT NULL,
  "nota" VARCHAR(200),
  CONSTRAINT "material_devuelto_pkey" PRIMARY KEY ("reserva_id", "adicional_id"),
  CONSTRAINT "material_devuelto_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "devolucion_de_material"("reserva_id") ON DELETE CASCADE ON UPDATE CASCADE,
  CHECK ("cantidad_entregada" BETWEEN 1 AND 99
     AND "devueltas_en_buen_estado" BETWEEN 0 AND "cantidad_entregada"
     AND "unidades_con_cargo" = "cantidad_entregada" - "devueltas_en_buen_estado"
     AND "precio_por_unidad" > 0
     AND "subtotal" = "unidades_con_cargo" * "precio_por_unidad"
     AND ("unidades_con_cargo" > 0 OR "nota" IS NULL))
);
