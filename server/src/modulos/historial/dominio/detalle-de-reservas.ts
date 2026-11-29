import type { Accion } from './categorias-del-historial';
import { enSoles, type LineaDeDetalle, rangoEnLima } from './linea-de-detalle';

const NOMBRE_DEL_CANAL: Record<string, string> = {
  web: 'Web',
  recepcion: 'Recepción',
};

const texto = (valor: unknown) => (typeof valor === 'string' ? valor : null);

export function detalleDelCheckIn(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const monto = texto(detalle.monto);
  const metodo = texto(detalle.metodo);
  const nombres: Record<string, string> = {
    efectivo: 'Efectivo',
    yape: 'Yape',
    plin: 'Plin',
  };
  return [
    { campo: 'Estado', antes: 'Confirmada', despues: 'En juego' },
    { campo: 'Saldo cobrado', antes: null, despues: enSoles(monto ?? '0.00') },
    ...(metodo
      ? [
          {
            campo: 'Método de pago',
            antes: null,
            despues: nombres[metodo] ?? metodo,
          },
        ]
      : []),
  ];
}

/** Lo que guardó una reserva al separarse: cancha, turno, montos y por dónde se hizo. */
/** Lo que guardó una reserva: cancha, turno y, al separarse, sus montos y por dónde se hizo. */
export function detalleDeReserva(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const [inicio, fin] = [texto(detalle.inicio), texto(detalle.fin)];
  const [precio, adelanto] = [texto(detalle.precio), texto(detalle.adelanto)];
  const canal = texto(detalle.canal);
  return [
    { campo: 'Cancha', antes: null, despues: texto(detalle.cancha) },
    {
      campo: 'Turno',
      antes: null,
      despues: inicio && fin ? rangoEnLima(inicio, fin) : null,
    },
    { campo: 'Precio', antes: null, despues: precio && enSoles(precio) },
    { campo: 'Adelanto', antes: null, despues: adelanto && enSoles(adelanto) },
    {
      campo: 'Canal',
      antes: null,
      despues: canal && (NOMBRE_DEL_CANAL[canal] ?? canal),
    },
  ].filter((linea) => linea.despues !== null);
}

/** Una ausencia retiene lo pagado; su corrección dice por qué se confirmó de nuevo. */
export function detalleDeAusencia(
  accion: 'AUSENCIA' | 'CORRECCION_DE_AUSENCIA',
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  if (accion === 'AUSENCIA')
    return [
      { campo: 'Estado', antes: 'Confirmada', despues: 'Ausente' },
      ...detalleDeReserva(detalle),
    ];
  return [
    { campo: 'Estado', antes: 'Ausente', despues: 'Confirmada' },
    { campo: 'Motivo', antes: null, despues: texto(detalle.motivo) },
  ];
}

/** El detalle de cada acción sobre una reserva. */
export function detalleDeReservas(
  accion: Accion,
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  if (accion === 'CHECK_IN') return detalleDelCheckIn(detalle);
  if (accion === 'AUSENCIA' || accion === 'CORRECCION_DE_AUSENCIA')
    return detalleDeAusencia(accion, detalle);
  return detalleDeReserva(detalle);
}
