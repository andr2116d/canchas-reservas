-- La regla anterior dejaba pasar una falla del local sin descripción: con NULL, el CHECK no falla.
ALTER TABLE "cancelacion_de_reserva" DROP CONSTRAINT "cancelacion_de_reserva_descripcion_segun_motivo";

ALTER TABLE "cancelacion_de_reserva" ADD CONSTRAINT "cancelacion_de_reserva_descripcion_segun_motivo" CHECK (
  ("motivo" = 'falla_del_local' AND "descripcion" IS NOT NULL AND char_length(btrim("descripcion")) BETWEEN 10 AND 300)
  OR ("motivo" = 'a_pedido_del_cliente' AND "descripcion" IS NULL)
);
