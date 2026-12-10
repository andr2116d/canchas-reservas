/**
 * Envuelve un `INSERT INTO cancelacion_de_reserva …` para que guarde en la misma sentencia el
 * detalle de cada turno, que la base exige: lo pagado del adelanto, devuelto entero salvo lo retenido.
 */
export function conDetallePorTurno(insertDeLaCancelacion: string): string {
  return `WITH canceladas AS (${insertDeLaCancelacion} RETURNING reserva_id, pagado, retenido)
    INSERT INTO cancelacion_de_turno (turno_de_reserva_id, reserva_id, minutos_de_anticipacion, desde_horas,
      porcentaje, anticipo, devuelto, retenido)
    SELECT t.id, c.reserva_id, 0, 0, CASE WHEN c.retenido = 0 THEN 100 ELSE 0 END,
      LEAST(r.adelanto, c.pagado), LEAST(r.adelanto, c.pagado) - c.retenido, c.retenido
    FROM canceladas c
    JOIN reserva r ON r.id = c.reserva_id
    JOIN turno_de_reserva t ON t.reserva_id = c.reserva_id`;
}
