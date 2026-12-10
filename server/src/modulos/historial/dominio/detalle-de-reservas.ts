import type { Accion } from './categorias-del-historial';
import {
  enSoles,
  horaEnLima,
  type LineaDeDetalle,
  rangoEnLima,
} from './linea-de-detalle';

const NOMBRE_DEL_CANAL: Record<string, string> = {
  web: 'Web',
  recepcion: 'Recepción',
};

const texto = (valor: unknown) => (typeof valor === 'string' ? valor : null);
const entero = (valor: unknown) =>
  typeof valor === 'number' && Number.isInteger(valor) ? String(valor) : null;

export function detalleDeEntregaDeMaterial(
  accion: Accion,
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const adicional = texto(detalle.adicional);
  const anterior = entero(detalle.cantidadAnterior);
  const nueva = entero(detalle.cantidadNueva);
  const cantidad: LineaDeDetalle | null =
    accion === 'CORRECCION_DE_MATERIAL'
      ? { campo: 'Cantidad', antes: anterior, despues: nueva }
      : accion === 'RETIRO_DE_MATERIAL'
        ? { campo: 'Cantidad', antes: anterior, despues: 'Retirado' }
        : { campo: 'Cantidad', antes: null, despues: nueva };
  return [
    { campo: 'Material', antes: null, despues: adicional },
    cantidad,
  ].filter((linea) => linea.despues !== null);
}

export function detalleDeDevolucionDeMaterial(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const total = texto(detalle.total);
  const estado =
    detalle.estadoDelCargo === 'SIN_CARGO' ? 'Sin cargo' : 'Pendiente';
  const decisiones: Record<string, string> = {
    ACEPTADO: 'Aceptado por el cliente',
    RECHAZADO: 'Rechazado por el cliente',
  };
  const decision = texto(detalle.decisionDelCargo);
  return [
    { campo: 'Total del cargo', antes: null, despues: total && enSoles(total) },
    { campo: 'Estado del cargo', antes: null, despues: estado },
    {
      campo: 'Decisión del cliente',
      antes: null,
      despues: decision && (decisiones[decision] ?? null),
    },
  ].filter((linea) => linea.despues !== null);
}

const METODOS: Record<string, string> = {
  efectivo: 'Efectivo',
  yape: 'Yape',
  plin: 'Plin',
};

export function detalleDeCobroDeMaterial(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const monto = texto(detalle.monto);
  const metodo = texto(detalle.metodo);
  return [
    {
      campo: 'Cargo de material cobrado',
      antes: null,
      despues: monto && enSoles(monto),
    },
    {
      campo: 'Método de pago',
      antes: null,
      despues: metodo && (METODOS[metodo] ?? metodo),
    },
  ].filter((linea) => linea.despues !== null);
}

export function detalleDelCheckIn(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const monto = texto(detalle.monto);
  const metodo = texto(detalle.metodo);
  const cancha = texto(detalle.cancha);
  return [
    { campo: 'Estado', antes: 'Confirmada', despues: 'En juego' },
    ...(cancha ? [{ campo: 'Cancha', antes: null, despues: cancha }] : []),
    { campo: 'Saldo cobrado', antes: null, despues: enSoles(monto ?? '0.00') },
    ...(metodo
      ? [
          {
            campo: 'Método de pago',
            antes: null,
            despues: METODOS[metodo] ?? metodo,
          },
        ]
      : []),
  ];
}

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

/** De qué cancha a cuál pasó la reserva por una falla del local, en qué turno y por qué. */
export function detalleDeReubicacion(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const [inicio, fin] = [texto(detalle.inicio), texto(detalle.fin)];
  return [
    {
      campo: 'Cancha',
      antes: texto(detalle.canchaAnterior),
      despues: texto(detalle.canchaNueva),
    },
    {
      campo: 'Turno',
      antes: null,
      despues: inicio && fin ? rangoEnLima(inicio, fin) : null,
    },
    { campo: 'Motivo', antes: null, despues: texto(detalle.motivo) },
  ].filter((linea) => linea.despues !== null);
}

/** Cómo se compensó una cancelación: en dinero, en crédito o con nada que devolver. */
function compensacion(dinero: string | null, credito: string | null) {
  if (dinero && dinero !== '0.00') return 'Devolución en dinero';
  if (credito && credito !== '0.00') return 'Crédito';
  return 'Ninguna';
}

const MOTIVOS: Record<string, string> = {
  A_PEDIDO_DEL_CLIENTE: 'A pedido del cliente',
  FALLA_DEL_LOCAL: 'Falla del local',
};

/** El rango que siguió cada hora; con una sola, el de la cancelación como siempre. */
function reglaAplicada(detalle: Record<string, unknown>): string | null {
  const regla = entero(detalle.regla);
  if (!regla) return null;
  const porTurno = Array.isArray(detalle.porTurno)
    ? (detalle.porTurno as Record<string, unknown>[])
    : [];
  if (porTurno.length < 2)
    return `Versión ${regla} · desde ${entero(detalle.desdeHoras)} h, ${entero(detalle.porcentaje)} %`;
  const horas = porTurno.map(
    (turno) =>
      `${horaEnLima(texto(turno.inicio) ?? '')} desde ${entero(turno.desdeHoras)} h, ${entero(turno.porcentaje)} %`,
  );
  return `Versión ${regla} · hora por hora: ${horas.join(' · ')}`;
}

/** Una cancelación: la reserva, la regla que aplicó, lo pagado y su reparto. */
export function detalleDeCancelacion(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const soles = (valor: unknown) => {
    const monto = texto(valor);
    return monto && enSoles(monto);
  };
  const linea = (campo: string, despues: string | null) => ({
    campo,
    antes: null,
    despues,
  });
  return [
    linea('Estado', 'Cancelada'),
    linea('Motivo', MOTIVOS[texto(detalle.motivo) ?? ''] ?? null),
    linea('Qué falló', texto(detalle.descripcion)),
    ...detalleDeReserva(detalle),
    linea('Regla aplicada', reglaAplicada(detalle)),
    linea('Pagado', soles(detalle.pagado)),
    linea(
      'Compensación',
      compensacion(texto(detalle.devueltoEnDinero), texto(detalle.acreditado)),
    ),
    linea('Devuelto en dinero', soles(detalle.devueltoEnDinero)),
    linea('Acreditado', soles(detalle.acreditado)),
    linea('Retenido', soles(detalle.retenido)),
  ].filter((fila) => fila.despues !== null);
}

/** Lo devuelto en dinero, con qué; o el crédito habilitado. */
function detalleDeCompensacion(
  accion: 'DEVOLUCION_ENTREGADA' | 'CREDITO_HABILITADO',
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const monto = texto(detalle.monto);
  if (accion === 'CREDITO_HABILITADO')
    return [
      {
        campo: 'Crédito habilitado',
        antes: null,
        despues: monto && enSoles(monto),
      },
    ];
  const metodo = texto(detalle.metodo);
  return [
    { campo: 'Devuelto', antes: null, despues: monto && enSoles(monto) },
    {
      campo: 'Método',
      antes: null,
      despues: metodo && (METODOS[metodo] ?? metodo),
    },
  ];
}

/** Cuando se cierran horas sin empezar, detalla qué horas quedaron libres y que no hubo devolución. */
function detalleDeFinalizacion(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const liberados = Array.isArray(detalle.turnosLiberados)
    ? (detalle.turnosLiberados as Record<string, unknown>[])
    : [];
  const rangos = liberados
    .map((turno) => {
      const [inicio, fin] = [texto(turno.inicio), texto(turno.fin)];
      return inicio && fin ? `${horaEnLima(inicio)} – ${horaEnLima(fin)}` : null;
    })
    .filter((rango): rango is string => rango !== null);
  if (rangos.length === 0) return [];
  return [
    { campo: 'Horas liberadas', antes: null, despues: rangos.join(' · ') },
    {
      campo: 'Devolución',
      antes: null,
      despues: 'Ninguna (se fueron antes)',
    },
  ];
}

/** El detalle de cada acción sobre una reserva. */
export function detalleDeReservas(
  accion: Accion,
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  if (accion === 'CHECK_IN') return detalleDelCheckIn(detalle);
  if (accion === 'FINALIZACION') return detalleDeFinalizacion(detalle);
  if (accion === 'CANCELACION') return detalleDeCancelacion(detalle);
  if (accion === 'REUBICACION') return detalleDeReubicacion(detalle);
  if (accion === 'DEVOLUCION_ENTREGADA' || accion === 'CREDITO_HABILITADO')
    return detalleDeCompensacion(accion, detalle);
  if (accion === 'COBRO_DE_MATERIAL') return detalleDeCobroDeMaterial(detalle);
  if (accion === 'DEVOLUCION_DE_MATERIAL')
    return detalleDeDevolucionDeMaterial(detalle);
  if (
    accion === 'ENTREGA_DE_MATERIAL' ||
    accion === 'CORRECCION_DE_MATERIAL' ||
    accion === 'RETIRO_DE_MATERIAL'
  ) {
    return detalleDeEntregaDeMaterial(accion, detalle);
  }
  if (accion === 'AUSENCIA' || accion === 'CORRECCION_DE_AUSENCIA')
    return detalleDeAusencia(accion, detalle);
  return detalleDeReserva(detalle);
}
