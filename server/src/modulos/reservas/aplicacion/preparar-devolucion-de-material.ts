import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { calcularCargoPorMaterial } from '../dominio/cargo-por-material';
import type { MaterialEntregadoDeReserva } from './entregar-material.use-case';

interface ConteoDeMaterialDevuelto {
  adicionalId: number;
  devueltasEnBuenEstado: number;
  nota?: string | null;
}

export const DECISIONES_DEL_CARGO = ['ACEPTADO', 'RECHAZADO'] as const;
type DecisionDelCargo = (typeof DECISIONES_DEL_CARGO)[number];

export interface DatosDeDevolucion {
  materiales: ConteoDeMaterialDevuelto[];
  decisionDelCargo?: DecisionDelCargo | null;
}

interface MaterialDevuelto {
  adicionalId: number;
  nombre: string;
  cantidadEntregada: number;
  devueltasEnBuenEstado: number;
  unidadesConCargo: number;
  precioPorUnidad: string;
  subtotal: string;
  nota: string | null;
}

export interface DevolucionRegistrada {
  registradaEn: Date;
  estadoDelCargo: 'SIN_CARGO' | 'PENDIENTE';
  decisionDelCargo: DecisionDelCargo | null;
  total: string;
  materiales: MaterialDevuelto[];
}

function indexarConteos(
  entregas: MaterialEntregadoDeReserva[],
  conteos: ConteoDeMaterialDevuelto[],
) {
  const porAdicional = new Map(
    conteos.map((conteo) => [conteo.adicionalId, conteo]),
  );
  if (
    conteos.length !== entregas.length ||
    porAdicional.size !== conteos.length ||
    entregas.some(({ adicionalId }) => !porAdicional.has(adicionalId))
  ) {
    throw new ReglaInvalidaError({
      materiales: 'Ingresa un conteo para cada material entregado.',
    });
  }
  return porAdicional;
}

export function prepararDevolucion(
  entregas: MaterialEntregadoDeReserva[],
  { materiales: conteos, decisionDelCargo }: DatosDeDevolucion,
  ahora: Date,
): DevolucionRegistrada {
  const porAdicional = indexarConteos(entregas, conteos);
  const materiales = entregas.map((entrega) => {
    const { devueltasEnBuenEstado, nota } = porAdicional.get(
      entrega.adicionalId,
    )!;
    if (nota && devueltasEnBuenEstado === entrega.cantidadEntregada) {
      throw new ReglaInvalidaError({
        nota: 'Solo los materiales con pérdidas o roturas admiten una nota.',
      });
    }
    return {
      adicionalId: entrega.adicionalId,
      nombre: entrega.nombre,
      entregadas: entrega.cantidadEntregada,
      devueltasEnBuenEstado,
      nota: nota || null,
      precioPorUnidad: Monto.crear(entrega.precioUnitario),
    };
  });
  const { subtotales, total } = calcularCargoPorMaterial(materiales);
  const hayCargo = total.centimos > 0;
  if (hayCargo && !decisionDelCargo) {
    throw new ReglaInvalidaError({
      decisionDelCargo: 'Indica si el cliente aceptó o rechazó el cargo.',
    });
  }
  return {
    registradaEn: ahora,
    estadoDelCargo: hayCargo ? 'PENDIENTE' : 'SIN_CARGO',
    decisionDelCargo: hayCargo ? (decisionDelCargo ?? null) : null,
    total: total.enSoles(),
    materiales: materiales.map(({ entregadas, ...material }, indice) => ({
      ...material,
      cantidadEntregada: entregadas,
      unidadesConCargo: subtotales[indice].unidadesConCargo,
      precioPorUnidad: material.precioPorUnidad.enSoles(),
      subtotal: subtotales[indice].subtotal.enSoles(),
    })),
  };
}
