import type { INestApplicationContext } from '@nestjs/common';
import { ConsultarAdelantoUseCase } from '../modulos/adelanto/aplicacion/consultar-adelanto.use-case';
import { ConsultarPlazoDePagoUseCase } from '../modulos/plazo-de-pago/aplicacion/consultar-plazo-de-pago.use-case';
import { ConsultarTarifasUseCase } from '../modulos/tarifas/aplicacion/consultar-tarifas.use-case';

const versionDe = (consultada: { vigente?: { version: number } | null }) =>
  consultada.vigente?.version ?? null;

/**
 * La versión que rige de cada regla al correr el comando: la configuración se guarda sobre ella.
 * Si alguien guarda otra mientras tanto, el comando falla y se vuelve a correr.
 */
export async function versionesVigentes(app: INestApplicationContext) {
  const [tarifas, adelanto, plazo] = await Promise.all([
    app.get(ConsultarTarifasUseCase).ejecutar(),
    app.get(ConsultarAdelantoUseCase).ejecutar(),
    app.get(ConsultarPlazoDePagoUseCase).ejecutar(),
  ]);
  return {
    tarifa: (tipo: string) =>
      versionDe(tarifas.tarifas.find((delTipo) => delTipo.tipo === tipo) ?? {}),
    adelanto: versionDe(adelanto),
    plazo: versionDe(plazo),
  };
}
