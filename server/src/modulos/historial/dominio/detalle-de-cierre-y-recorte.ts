import {
  enSoles,
  horaEnLima,
  type LineaDeDetalle,
  rangoEnLima,
} from './linea-de-detalle';

const texto = (valor: unknown) => (typeof valor === 'string' ? valor : null);

/** Cuando se cierran horas sin empezar, detalla qué horas quedaron libres y que no hubo devolución. */
export function detalleDeFinalizacion(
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

/** Un recorte de últimos turnos: el nuevo horario, lo retenido y si hubo devolución o crédito. */
export function detalleDeRecorte(
  detalle: Record<string, unknown>,
): LineaDeDetalle[] {
  const soles = (valor: unknown) => {
    const monto = texto(valor);
    return monto && monto !== '0.00' ? enSoles(monto) : null;
  };
  const [inicio, finAnterior, finNuevo] = [
    texto(detalle.inicio),
    texto(detalle.finAnterior),
    texto(detalle.finNuevo),
  ];
  const [precioAntes, precioDespues] = [
    texto(detalle.precioAnterior),
    texto(detalle.precioNuevo),
  ];
  const linea = (
    campo: string,
    antes: string | null,
    despues: string | null,
  ) => ({ campo, antes, despues });
  return [
    linea('Cancha', null, texto(detalle.cancha)),
    linea(
      'Horario',
      inicio && finAnterior ? rangoEnLima(inicio, finAnterior) : null,
      inicio && finNuevo ? rangoEnLima(inicio, finNuevo) : null,
    ),
    linea(
      'Precio',
      precioAntes ? enSoles(precioAntes) : null,
      precioDespues ? enSoles(precioDespues) : null,
    ),
    linea('Retenido', null, soles(detalle.retenido)),
    linea('Devuelto en dinero', null, soles(detalle.devueltoEnDinero)),
    linea('Devuelto al medio', null, soles(detalle.devueltoPorLaPasarela)),
    linea('Acreditado', null, soles(detalle.acreditado)),
  ].filter((fila) => fila.despues !== null);
}
