import { Monto } from '../../../compartido/dominio/monto.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { validarCantidadEntregada } from './cantidad-entregada';

interface MaterialDevuelto {
  entregadas: number;
  devueltasEnBuenEstado: number;
  precioPorUnidad: Monto;
}

export function calcularCargoPorMaterial(
  material: readonly MaterialDevuelto[],
) {
  const subtotales = material.map(
    ({ entregadas, devueltasEnBuenEstado, precioPorUnidad }) => {
      validarCampos({
        entregadas: () => validarCantidadEntregada(entregadas),
        devueltasEnBuenEstado: () => {
          if (
            !Number.isInteger(devueltasEnBuenEstado) ||
            devueltasEnBuenEstado < 0 ||
            devueltasEnBuenEstado > entregadas
          ) {
            throw new ValorInvalidoError(
              'Ingresa una cantidad entera entre cero y lo entregado.',
            );
          }
          return devueltasEnBuenEstado;
        },
      });
      const unidadesConCargo = entregadas - devueltasEnBuenEstado;
      return {
        unidadesConCargo,
        precioPorUnidad,
        subtotal: Monto.desdeCentimos(
          unidadesConCargo * precioPorUnidad.centimos,
        ),
      };
    },
  );
  const total = Monto.desdeCentimos(
    subtotales.reduce((suma, linea) => suma + linea.subtotal.centimos, 0),
  );
  return { subtotales, total };
}
