import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import {
  NOMBRE_DEL_TIPO,
  type TipoDeCancha,
} from '../../../compartido/dominio/tipo-de-cancha';
import type { Tarifa } from './tarifa';

/** La versión que rige para un tipo de cancha, si alguna vez se guardó una. */
export interface TarifaGuardada {
  id: number;
  tarifa: Tarifa;
}

function datosDe(vigente: Tarifa | undefined) {
  if (!vigente) return {};
  return {
    precioDia: vigente.precioDia.enSoles(),
    precioNoche: vigente.precioNoche.enSoles(),
    duracionDelTurnoHoras: vigente.duracion.horas,
    ofreceTurnoCorto: vigente.ofreceTurnoCorto,
  };
}

/**
 * Otra persona guardó otra tarifa del mismo tipo mientras se editaba. Son varios datos: el
 * aviso va para todo el formulario, con la tarifa vigente para revisarla.
 */
export class TarifaCambioMientrasSeEditabaError extends ConflictoError {
  constructor(
    tipo: TipoDeCancha,
    vigente: Tarifa | undefined,
    version: number | null,
  ) {
    const deLaTarifa = `La tarifa de ${NOMBRE_DEL_TIPO[tipo]} cambió mientras se editaba`;
    const mensaje = vigente
      ? `${deLaTarifa}: ahora es de S/ ${vigente.precioDia.enSoles()} de día y S/ ${vigente.precioNoche.enSoles()} de noche, con turnos de ${vigente.duracion.horas} h. Revísala y guarda otra vez.`
      : `${deLaTarifa}: ya no hay una guardada. Recarga la página.`;
    super(mensaje, {}, { version, ...datosDe(vigente) });
  }
}

/**
 * Qué guardar: nada si ya rige esa tarifa (aunque el formulario esté desactualizado), la pedida
 * si se editó sobre la versión vigente del tipo, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: TarifaGuardada | undefined,
  pedido: { tarifa: Tarifa; versionLeida: number | null },
): Tarifa | undefined {
  const regla: ReglaDeGuardado<Tarifa> = {
    iguales: (a, b) => a.igualA(b),
    conflicto: (vigente, version) =>
      new TarifaCambioMientrasSeEditabaError(
        pedido.tarifa.tipo,
        vigente,
        version,
      ),
  };
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.tarifa },
    { valor: pedido.tarifa, versionLeida: pedido.versionLeida },
    regla,
  );
}
