import type { INestApplicationContext } from '@nestjs/common';
import { ConsultarAdelantoUseCase } from '../modulos/adelanto/aplicacion/consultar-adelanto.use-case';
import { ConsultarHorarioUseCase } from '../modulos/horario/aplicacion/consultar-horario.use-case';
import { ConsultarReglaDeCancelacionUseCase } from '../modulos/cancelacion/aplicacion/consultar-regla-de-cancelacion.use-case';
import { ConsultarPlazoDePagoUseCase } from '../modulos/plazo-de-pago/aplicacion/consultar-plazo-de-pago.use-case';
import { ConsultarTarifasUseCase } from '../modulos/tarifas/aplicacion/consultar-tarifas.use-case';

const versionDe = (consultada: { vigente?: { version: number } | null }) =>
  consultada.vigente?.version ?? null;

/**
 * La versión que rige de cada regla al correr el comando: la configuración se guarda sobre ella.
 * Si alguien guarda otra mientras tanto, el comando falla y se vuelve a correr.
 */
export async function versionesVigentes(app: INestApplicationContext) {
  const [tarifas, horario, regla, adelanto, plazo] = await Promise.all([
    app.get(ConsultarTarifasUseCase).ejecutar(),
    app.get(ConsultarHorarioUseCase).ejecutar(),
    app.get(ConsultarReglaDeCancelacionUseCase).ejecutar(),
    app.get(ConsultarAdelantoUseCase).ejecutar(),
    app.get(ConsultarPlazoDePagoUseCase).ejecutar(),
  ]);
  return {
    tarifa: (tipo: string) =>
      versionDe(tarifas.tarifas.find((delTipo) => delTipo.tipo === tipo) ?? {}),
    horario: versionDe(horario),
    regla: versionDe(regla),
    adelanto: versionDe(adelanto),
    plazo: versionDe(plazo),
  };
}
