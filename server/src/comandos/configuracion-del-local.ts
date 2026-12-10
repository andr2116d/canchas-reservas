import type { INestApplicationContext } from '@nestjs/common';
import { Correo } from '../compartido/dominio/correo.value-object';
import { PrismaService } from '../compartido/infraestructura/prisma/prisma.service';
import { ConsultarAdelantoUseCase } from '../modulos/adelanto/aplicacion/consultar-adelanto.use-case';
import {
  type DatosDelAdelanto,
  DefinirAdelantoUseCase,
} from '../modulos/adelanto/aplicacion/definir-adelanto.use-case';
import {
  type DatosDeLaRegla,
  DefinirReglaDeCancelacionUseCase,
} from '../modulos/cancelacion/aplicacion/definir-regla-de-cancelacion.use-case';
import { RegistrarCanchasUseCase } from '../modulos/canchas/aplicacion/registrar-canchas.use-case';
import {
  Cancha,
  type DatosDeCancha,
} from '../modulos/canchas/dominio/cancha.entity';
import {
  type DatosDelHorario,
  DefinirHorarioUseCase,
} from '../modulos/horario/aplicacion/definir-horario.use-case';
import { ConsultarPlazoDePagoUseCase } from '../modulos/plazo-de-pago/aplicacion/consultar-plazo-de-pago.use-case';
import {
  type DatosDelPlazo,
  DefinirPlazoDePagoUseCase,
} from '../modulos/plazo-de-pago/aplicacion/definir-plazo-de-pago.use-case';
import {
  type DatosDeTarifa,
  DefinirTarifaUseCase,
} from '../modulos/tarifas/aplicacion/definir-tarifa.use-case';
import {
  ACCESO_REPOSITORY,
  type AccesoRepository,
} from '../modulos/usuarios/dominio/acceso.repository';

/** Lo que administración define al abrir el local, con la misma forma que en la API. */
export interface ConfiguracionDelLocal {
  canchas: DatosDeCancha[];
  tarifas: Record<string, DatosDeTarifa>;
  horario: DatosDelHorario;
  cancelacion: DatosDeLaRegla;
  adelanto: Omit<DatosDelAdelanto, 'versionLeida'>;
  plazoDePago: Omit<DatosDelPlazo, 'versionLeida'>;
}

async function administradorPorCorreo(
  app: INestApplicationContext,
  correo: string,
): Promise<number> {
  const acceso = app.get<AccesoRepository>(ACCESO_REPOSITORY, {
    strict: false,
  });
  const cuenta = await acceso.buscarPorCorreo(Correo.crear(correo));
  if (cuenta?.rol !== 'ADMINISTRADOR' || cuenta.estado !== 'ACTIVO')
    throw new Error('No hay una cuenta de administración con ese correo.');
  return cuenta.usuarioId;
}

/** Registra solo las canchas cuyo nombre aún no existe. */
async function registrarLasQueFaltan(
  app: INestApplicationContext,
  canchas: DatosDeCancha[],
  administradorId: number,
): Promise<string> {
  const existentes = await app.get(PrismaService).cancha.findMany({
    where: {
      nombreNormalizado: {
        in: canchas.map((datos) => Cancha.crear(datos).nombreNormalizado),
      },
    },
    select: { nombreNormalizado: true },
  });
  const ocupados = new Set(existentes.map((c) => c.nombreNormalizado));
  const faltan = canchas.filter(
    (datos) => !ocupados.has(Cancha.crear(datos).nombreNormalizado),
  );
  if (faltan.length === 0) return 'Canchas: ya existían todas.';
  await app.get(RegistrarCanchasUseCase).ejecutar(faltan, administradorId);
  return `Canchas: ${faltan.map((c) => c.nombre).join(', ')}.`;
}

// El comando pone los valores de la configuración sobre la versión que rige al correrlo.
const versionDelPlazo = async (app: INestApplicationContext) =>
  (await app.get(ConsultarPlazoDePagoUseCase).ejecutar()).vigente?.version ??
  null;

const versionDelAdelanto = async (app: INestApplicationContext) =>
  (await app.get(ConsultarAdelantoUseCase).ejecutar()).vigente?.version ?? null;

const resultado = (regla: string, { cambio }: { cambio: boolean }) =>
  `${regla}: ${cambio ? 'guardada' : 'ya estaba así'}.`;

/**
 * Deja el local listo para recibir reservas, a nombre de la cuenta de administración. Se
 * puede volver a correr: no repite canchas y guardar los mismos valores no crea versiones.
 */
export async function configurarElLocal(
  app: INestApplicationContext,
  correo: string,
  configuracion: ConfiguracionDelLocal,
): Promise<string[]> {
  const id = await administradorPorCorreo(app, correo);
  const hechos = [];
  for (const [tipo, tarifa] of Object.entries(configuracion.tarifas))
    hechos.push(
      resultado(
        `Tarifa de ${tipo}`,
        await app.get(DefinirTarifaUseCase).ejecutar(tipo, tarifa, id),
      ),
    );
  hechos.push(
    resultado(
      'Horario',
      await app.get(DefinirHorarioUseCase).ejecutar(configuracion.horario, id),
    ),
    resultado(
      'Regla de cancelación',
      await app
        .get(DefinirReglaDeCancelacionUseCase)
        .ejecutar(configuracion.cancelacion, id),
    ),
    resultado(
      'Adelanto',
      await app.get(DefinirAdelantoUseCase).ejecutar(
        {
          ...configuracion.adelanto,
          versionLeida: await versionDelAdelanto(app),
        },
        id,
      ),
    ),
    resultado(
      'Plazo para pagar',
      await app.get(DefinirPlazoDePagoUseCase).ejecutar(
        {
          ...configuracion.plazoDePago,
          versionLeida: await versionDelPlazo(app),
        },
        id,
      ),
    ),
    await registrarLasQueFaltan(app, configuracion.canchas, id),
  );
  return hechos;
}
