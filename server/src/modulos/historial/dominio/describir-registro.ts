import type { Accion, Categoria } from './categorias-del-historial';
import {
  detalleDeLaRegla,
  detalleDelAdelanto,
  detalleDelHorario,
  detalleDelPlazo,
  detalleDelTope,
  detalleDeTarifa,
  detalleDeVentana,
  type RangoDeLaRegla,
  type VersionDeTarifa,
  type VersionDeVentana,
  type VersionDelAdelanto,
  type VersionDelPlazo,
  type VersionDelTope,
  type Versiones,
} from './detalle-de-configuracion';
import {
  detalleDeAdicional,
  detalleDeBloqueo,
  detalleDeCancha,
} from './detalle-del-catalogo';
import { detalleDeReclamo } from './detalle-de-reclamos';
import { detalleDeDatosDelLocal } from './detalle-del-local';
import { detalleDeReservas } from './detalle-de-reservas';
import {
  enSoles,
  type LineaDeDetalle,
  tamanoLegible,
} from './linea-de-detalle';

const CAMPOS_DE_CAJA = {
  efectivoEsperado: 'Efectivo esperado',
  efectivoContado: 'Efectivo contado',
  observacion: 'Observación',
  motivo: 'Motivo de reapertura',
} as const;

function detalleDeCaja(detalle: Record<string, unknown>): LineaDeDetalle[] {
  return Object.entries(CAMPOS_DE_CAJA).flatMap(([clave, campo]) => {
    const valor = detalle[clave];
    return typeof valor === 'string'
      ? [
          {
            campo,
            antes: null,
            despues: clave.startsWith('efectivo') ? enSoles(valor) : valor,
          },
        ]
      : [];
  });
}

/** Lo que trae cada registro antes de escribirlo para leerse. */
export interface RegistroSinDescribir {
  categoria: Categoria;
  accion: Accion;
  /** Nombre de lo afectado, o su clave (como `FUTBOL_7`) si es un tipo. */
  sujeto: string | null;
  detalle: unknown;
}

const SUJETO_FIJO: Partial<Record<Categoria, string>> = {
  HORARIO: 'Horario de atención',
  CANCELACION: 'Regla de cancelación',
  ADELANTO: 'Adelanto mínimo',
  VENTANA_DE_LLEGADA: 'Ventana de check-in',
  PLAZO_DE_PAGO: 'Plazo para pagar el adelanto',
  TOPE_DE_TURNOS: 'Turnos seguidos por reserva',
  DATOS_DEL_LOCAL: 'Datos del local',
};

function sujetoLegible({
  categoria,
  sujeto,
}: RegistroSinDescribir): string | null {
  if (categoria === 'TARIFAS') return sujeto && tamanoLegible(sujeto);
  return SUJETO_FIJO[categoria] ?? sujeto;
}

function lineas({
  categoria,
  accion,
  detalle,
}: RegistroSinDescribir): LineaDeDetalle[] {
  if (detalle === null || detalle === undefined) return [];
  switch (categoria) {
    case 'TARIFAS':
      return detalleDeTarifa(detalle as Versiones<VersionDeTarifa>);
    case 'HORARIO':
      return detalleDelHorario(
        detalle as Parameters<typeof detalleDelHorario>[0],
      );
    case 'CANCELACION':
      return detalleDeLaRegla(detalle as Versiones<RangoDeLaRegla[]>);
    case 'ADELANTO':
      return detalleDelAdelanto(detalle as Versiones<VersionDelAdelanto>);
    case 'VENTANA_DE_LLEGADA':
      return detalleDeVentana(detalle as Versiones<VersionDeVentana>);
    case 'PLAZO_DE_PAGO':
      return detalleDelPlazo(detalle as Versiones<VersionDelPlazo>);
    case 'TOPE_DE_TURNOS':
      return detalleDelTope(detalle as Versiones<VersionDelTope>);
    case 'CANCHAS':
      return accion === 'EDICION'
        ? detalleDeCancha(detalle as Parameters<typeof detalleDeCancha>[0])
        : [];
    case 'MANTENIMIENTO':
      return detalleDeBloqueo(
        detalle as Parameters<typeof detalleDeBloqueo>[0],
      );
    case 'ADICIONALES':
      return detalleDeAdicional(accion, detalle as Record<string, unknown>);
    case 'RECLAMOS':
      return detalleDeReclamo(accion, detalle as Record<string, unknown>);
    case 'RESERVAS':
      return detalleDeReservas(accion, detalle as Record<string, unknown>);
    case 'CAJA':
      return detalleDeCaja(detalle as Record<string, unknown>);
    case 'DATOS_DEL_LOCAL':
      return detalleDeDatosDelLocal(accion, detalle as Record<string, unknown>);
    default:
      return [];
  }
}

/** Escribe el sujeto y el detalle de un registro para que se lean sin conocer cómo se guardaron. */
export function describirRegistro(registro: RegistroSinDescribir): {
  sujeto: string | null;
  detalle: LineaDeDetalle[];
} {
  return { sujeto: sujetoLegible(registro), detalle: lineas(registro) };
}
