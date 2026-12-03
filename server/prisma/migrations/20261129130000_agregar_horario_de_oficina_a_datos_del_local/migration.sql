-- Horario de oficina: días y horas en que se atienden y responden los reclamos. Las versiones
-- anteriores toman el de administración: lunes a viernes, de 08:00 a 16:00.
-- AlterTable
ALTER TABLE "datos_del_local" ADD COLUMN     "dias_de_oficina" "dia_de_la_semana"[] DEFAULT ARRAY['lunes', 'martes', 'miercoles', 'jueves', 'viernes']::"dia_de_la_semana"[],
ADD COLUMN     "minuto_de_apertura_de_oficina" SMALLINT NOT NULL DEFAULT 480,
ADD COLUMN     "minuto_de_cierre_de_oficina" SMALLINT NOT NULL DEFAULT 960;


-- Al menos un día, sin repetir, y un cierre después de la apertura dentro del día.
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_horario_de_oficina_valido" CHECK (
  "dias_de_oficina" IS NOT NULL AND cardinality("dias_de_oficina") BETWEEN 1 AND 7
  AND "minuto_de_apertura_de_oficina" BETWEEN 0 AND 1439
  AND "minuto_de_cierre_de_oficina" BETWEEN 1 AND 1440
  AND "minuto_de_apertura_de_oficina" < "minuto_de_cierre_de_oficina"
);

-- El historial también nombra el horario de oficina cuando cambia.
ALTER TABLE "datos_del_local" DROP CONSTRAINT "datos_del_local_campos_cambiados_conocidos";
ALTER TABLE "datos_del_local" ADD CONSTRAINT "datos_del_local_campos_cambiados_conocidos" CHECK (
  "campos_cambiados" IS NOT NULL
  AND "campos_cambiados" <@ ARRAY['razonSocial', 'ruc', 'direccion', 'distrito', 'celular', 'fijo', 'correo', 'horarioDeOficina']::text[]
);
