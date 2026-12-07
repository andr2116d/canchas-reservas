import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../../compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../../../compartido/infraestructura/prisma/prisma.service';
import type { AlmacenDeLaSesion } from './almacen-de-la-sesion';

// La sesión da acceso al número: se cifra atada a su columna, como los datos del local.
const CONTEXTO = 'sesion_de_whatsapp.valor_cifrado';

/** La sesión de WhatsApp Web en PostgreSQL, cifrada; sobrevive a cada despliegue. */
@Injectable()
export class PrismaAlmacenDeLaSesion implements AlmacenDeLaSesion {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async leer(claves: string[]): Promise<Map<string, string>> {
    const filas = await this.prisma.sesionDeWhatsapp.findMany({
      where: { clave: { in: claves } },
    });
    return new Map(
      filas.map(({ clave, valorCifrado }) => [
        clave,
        this.cifrador.descifrar(valorCifrado, CONTEXTO),
      ]),
    );
  }

  async guardar(valores: Map<string, string | null>): Promise<void> {
    const borrar = [...valores].filter(([, v]) => v === null).map(([c]) => c);
    const escribir = [...valores].filter(
      (entrada): entrada is [string, string] => entrada[1] !== null,
    );
    await this.prisma.$transaction([
      this.prisma.sesionDeWhatsapp.deleteMany({
        where: { clave: { in: borrar } },
      }),
      ...escribir.map(([clave, valor]) => {
        const valorCifrado = this.cifrador.cifrar(valor, CONTEXTO);
        return this.prisma.sesionDeWhatsapp.upsert({
          where: { clave },
          create: { clave, valorCifrado },
          update: { valorCifrado },
        });
      }),
    ]);
  }

  async borrarTodo(): Promise<void> {
    await this.prisma.sesionDeWhatsapp.deleteMany();
  }
}
