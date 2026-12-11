import type { INestApplicationContext } from '@nestjs/common';
import { Correo } from '../compartido/dominio/correo.value-object';
import { PrismaService } from '../compartido/infraestructura/prisma/prisma.service';
import { versionesVigentes } from './versiones-vigentes';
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

const resultado = (regla: string, { cambio }: { cambio: boolean }) =>
  `${regla}: ${cambio ? 'guardada' : 'ya estaba así'}.`;

type Versiones = Awaited<ReturnType<typeof versionesVigentes>>;

/** Guarda la tarifa de cada tipo sobre su versión vigente. */
async function guardarLasTarifas(
  app: INestApplicationContext,
  { tarifas }: ConfiguracionDelLocal,
  id: number,
  versiones: Versiones,
): Promise<string[]> {
  const hechos = [];
  for (const [tipo, tarifa] of Object.entries(tarifas)) {
    const guardado = await app
      .get(DefinirTarifaUseCase)
      .ejecutar(tipo, { ...tarifa, versionLeida: versiones.tarifa(tipo) }, id);
    hechos.push(resultado(`Tarifa de ${tipo}`, guardado));
  }
  return hechos;
}

/** Guarda el horario, la regla de cancelación, el adelanto y el plazo, cada uno sobre su versión. */
async function guardarLasReglas(
  app: INestApplicationContext,
  configuracion: ConfiguracionDelLocal,
  id: number,
  versiones: Versiones,
): Promise<string[]> {
  const { horario, cancelacion, adelanto, plazoDePago } = configuracion;
  return [
    resultado(
      'Horario',
      await app
        .get(DefinirHorarioUseCase)
        .ejecutar({ ...horario, versionLeida: versiones.horario }, id),
    ),
    resultado(
      'Regla de cancelación',
      await app
        .get(DefinirReglaDeCancelacionUseCase)
        .ejecutar({ ...cancelacion, versionLeida: versiones.regla }, id),
    ),
    resultado(
      'Adelanto',
      await app
        .get(DefinirAdelantoUseCase)
        .ejecutar({ ...adelanto, versionLeida: versiones.adelanto }, id),
    ),
    resultado(
      'Plazo para pagar',
      await app
        .get(DefinirPlazoDePagoUseCase)
        .ejecutar({ ...plazoDePago, versionLeida: versiones.plazo }, id),
    ),
  ];
}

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
  const versiones = await versionesVigentes(app);
  return [
    ...(await guardarLasTarifas(app, configuracion, id, versiones)),
    ...(await guardarLasReglas(app, configuracion, id, versiones)),
    await registrarLasQueFaltan(app, configuracion.canchas, id),
  ];
}
