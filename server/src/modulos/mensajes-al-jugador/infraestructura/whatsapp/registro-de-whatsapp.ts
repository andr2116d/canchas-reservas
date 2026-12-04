import { Logger } from '@nestjs/common';
import type {
  EnviadorDeWhatsapp,
  WhatsappPorEnviar,
} from '../../aplicacion/enviador-de-whatsapp.port';

/** Sin Meta configurado (desarrollo y pruebas): no envía nada, solo anota la plantilla y el final del número. */
export class RegistroDeWhatsappAdapter implements EnviadorDeWhatsapp {
  readonly modo = 'REGISTRO' as const;
  private readonly registro = new Logger('WhatsApp');
  private enviados = 0;

  enviar({ para, plantilla }: WhatsappPorEnviar): Promise<{ codigo: string }> {
    this.enviados += 1;
    this.registro.log(
      `Sin enviar (modo registro): ${plantilla} a …${para.slice(-3)}`,
    );
    return Promise.resolve({
      codigo: `registro-${Date.now()}-${this.enviados}`,
    });
  }
}
