import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { EnviarCorreoUseCase } from '../../correo/api-correo';
import {
  ENVIADOR_DE_WHATSAPP,
  type EnviadorDeWhatsapp,
  leerDestinoDePrueba,
  PLANTILLA_DEL_CODIGO_DE_RESERVAS,
} from '../../mensajes-al-jugador/api-mensajes-al-jugador';
import type { EntregaDelCodigo } from '../aplicacion/vinculaciones.port';
import type { CanalDelCodigo } from '../dominio/vinculacion';

@Injectable()
export class EntregaDelCodigoAdapter implements EntregaDelCodigo {
  private readonly registro = new Logger('Vinculación de reservas');

  constructor(
    private readonly correo: EnviarCorreoUseCase,
    @Inject(ENVIADOR_DE_WHATSAPP) private readonly whatsapp: EnviadorDeWhatsapp,
  ) {}

  async enviar(canal: CanalDelCodigo, destino: string, codigo: string) {
    try {
      if (canal === 'WHATSAPP') {
        const para =
          process.env.NODE_ENV === 'production'
            ? `51${destino}`
            : leerDestinoDePrueba(process.env);
        if (!para || this.whatsapp.modo === 'REGISTRO') throw new Error();
        await this.whatsapp.enviar({
          para,
          plantilla: PLANTILLA_DEL_CODIGO_DE_RESERVAS,
          parametros: [codigo],
          ruta: '',
          autenticacion: true,
        });
        return;
      }
      const texto = `El código de La Previa es ${codigo}. Vence en 10 minutos. No lo compartas.`;
      await this.correo.ejecutar({
        para: destino,
        asunto: 'Código para vincular reservas',
        texto,
        html: `<p>${texto}</p>`,
      });
    } catch {
      this.registro.warn(`No se pudo entregar un código por ${canal}.`);
      throw new ConflictoError(
        'No se pudo enviar el código. Prueba con el otro medio o acude a recepción.',
        {},
      );
    }
  }
}
