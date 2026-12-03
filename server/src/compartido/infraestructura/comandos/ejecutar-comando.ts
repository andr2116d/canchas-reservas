import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../../app.module';
import { DominioError } from '../../dominio/dominio.error';

/**
 * Levanta la app sin servidor HTTP, ejecuta la tarea y muestra su resultado.
 * Si falla, antepone `fallo` al motivo, sin detalles internos, y termina con error.
 */
export function ejecutarComando(
  tarea: (app: INestApplicationContext) => Promise<string>,
  fallo = 'No se pudo crear la cuenta.',
): void {
  const ejecucion = async () => {
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: false,
      abortOnError: false,
    });
    try {
      process.stdout.write(`${await tarea(app)}\n`);
    } finally {
      await app.close();
    }
  };
  void ejecucion().catch((error: unknown) => {
    const mensaje =
      error instanceof DominioError
        ? Object.values(error.errores).join(' ')
        : error instanceof Error && error.name === 'Error'
          ? error.message
          : 'Revisa los parámetros y la configuración de la base.';
    process.stderr.write(`${fallo} ${mensaje}\n`);
    process.exitCode = 1;
  });
}
