import { hkdfSync } from 'node:crypto';
import {
  type Challenge,
  createChallenge,
  randomInt,
  type Solution,
  verifySolution,
} from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import type { Reloj } from '../../../../compartido/aplicacion/reloj.port';
import type { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { VerificadorDePersonas } from '../../aplicacion/verificador-de-personas.port';

const ALGORITMO = 'PBKDF2/SHA-256';
const VIGENCIA = 10 * 60 * 1000;
// Intentos que hace el navegador: entre 5 000 y 10 000, cada uno con `costo` vueltas de PBKDF2.
const INTENTOS = { minimo: 5_000, maximo: 10_000 };

interface SolucionRecibida {
  challenge: Challenge;
  solution: Solution;
}

/** Lo que manda el widget: el desafío y su solución, como JSON en base64. */
function leerSolucion(texto: string): SolucionRecibida | null {
  try {
    const datos: unknown = JSON.parse(Buffer.from(texto, 'base64').toString());
    const { challenge, solution } = (datos ?? {}) as Partial<SolucionRecibida>;
    if (typeof challenge?.signature !== 'string' || !challenge.parameters)
      return null;
    if (typeof solution?.counter !== 'number') return null;
    return { challenge, solution };
  } catch {
    return null;
  }
}

/** Dos secretos propios del desafío, derivados de la clave del hash para no sumar otra clave. */
function secretosDesde(claveHash: Buffer) {
  const derivar = (uso: string) =>
    Buffer.from(hkdfSync('sha256', claveHash, '', uso, 32)).toString('hex');
  return {
    hmacSignatureSecret: derivar('la-previa/desafios/firma'),
    hmacKeySignatureSecret: derivar('la-previa/desafios/clave'),
  };
}

/**
 * Desafío ALTCHA de prueba de trabajo (PBKDF2), firmado con HMAC y con vencimiento. La firma de
 * cada desafío resuelto se guarda hasta que vence: la misma solución no se acepta dos veces.
 */
export class AltchaVerificadorDePersonas implements VerificadorDePersonas {
  private readonly secretos: ReturnType<typeof secretosDesde>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly reloj: Reloj,
    claveHash: Buffer,
    private readonly costo: number,
  ) {
    this.secretos = secretosDesde(claveHash);
  }

  async desafio(): Promise<Record<string, unknown>> {
    const desafio = await createChallenge({
      algorithm: ALGORITMO,
      cost: this.costo,
      counter: randomInt(INTENTOS.maximo, INTENTOS.minimo),
      deriveKey,
      expiresAt: new Date(this.reloj.ahora().getTime() + VIGENCIA),
      ...this.secretos,
    });
    return desafio as unknown as Record<string, unknown>;
  }

  async verificar(texto: string): Promise<boolean> {
    const recibida = leerSolucion(texto);
    if (!recibida) return false;
    const valida = await verifySolution({
      ...recibida,
      deriveKey,
      ...this.secretos,
    }).catch(() => ({ verified: false }));
    if (!valida.verified) return false;
    return this.usarUnaVez(recibida.challenge);
  }

  /** Guarda la firma del desafío; si ya estaba, la solución se está reutilizando. */
  private async usarUnaVez(desafio: Challenge): Promise<boolean> {
    const ahora = this.reloj.ahora();
    await this.prisma.desafioUsado.deleteMany({
      where: { venceEn: { lt: ahora } },
    });
    const venceEn = new Date(
      (desafio.parameters.expiresAt ?? 0) * 1000 || ahora.getTime() + VIGENCIA,
    );
    const nuevas = await this.prisma.$executeRaw`
      INSERT INTO desafio_usado (firma, vence_en)
      VALUES (${desafio.signature}, ${venceEn})
      ON CONFLICT (firma) DO NOTHING`;
    return nuevas === 1;
  }
}
