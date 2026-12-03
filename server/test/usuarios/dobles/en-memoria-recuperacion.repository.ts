import type { GeneradorDeCodigoDeRecuperacion } from '../../../src/modulos/usuarios/aplicacion/generador-de-codigo-de-recuperacion.port';
import type {
  CambioConEnlace,
  EnlaceNuevo,
  RecuperacionRepository,
} from '../../../src/modulos/usuarios/dominio/recuperacion.repository';

export interface EnlaceGuardado extends EnlaceNuevo {
  reemplazadoEn?: Date;
  usadoEn?: Date;
}

/** Guarda los enlaces en memoria con las mismas reglas que la base: uno vigente por cuenta. */
export class EnMemoriaRecuperacionRepository implements RecuperacionRepository {
  readonly enlaces: EnlaceGuardado[] = [];
  readonly pedidosDelPersonal: number[] = [];
  readonly contrasenasCambiadas: { usuarioId: number; hash: string }[] = [];
  /** Correo de cada cuenta, por su id. */
  readonly correos = new Map<number, string>();

  reemplazarEnlace(enlace: EnlaceNuevo): Promise<void> {
    for (const previo of this.enlaces) {
      if (previo.usuarioId === enlace.usuarioId && !previo.usadoEn) {
        previo.reemplazadoEn ??= enlace.creadoEn;
      }
    }
    this.enlaces.push({ ...enlace });
    return Promise.resolve();
  }

  registrarPedido(usuarioId: number): Promise<void> {
    this.pedidosDelPersonal.push(usuarioId);
    return Promise.resolve();
  }

  sirveElEnlace(codigoHash: string, ahora: Date): Promise<boolean> {
    return Promise.resolve(this.vigente(codigoHash, ahora) !== undefined);
  }

  cambiarConEnlace({
    codigoHash,
    contrasenaHashNueva,
    ahora,
  }: CambioConEnlace): Promise<string | undefined> {
    const enlace = this.vigente(codigoHash, ahora);
    if (!enlace) return Promise.resolve(undefined);
    enlace.usadoEn = ahora;
    this.contrasenasCambiadas.push({
      usuarioId: enlace.usuarioId,
      hash: contrasenaHashNueva,
    });
    return Promise.resolve(this.correos.get(enlace.usuarioId));
  }

  private vigente(codigoHash: string, ahora: Date): EnlaceGuardado | undefined {
    const enlace = this.enlaces.find((e) => e.codigoHash === codigoHash);
    const sirve =
      enlace &&
      !enlace.usadoEn &&
      !enlace.reemplazadoEn &&
      enlace.venceEn > ahora;
    return sirve ? enlace : undefined;
  }
}

/** Códigos predecibles (`codigo-1`, `codigo-2`…) y un hash que deja ver de qué código viene. */
export class GeneradorDeCodigoDePrueba implements GeneradorDeCodigoDeRecuperacion {
  private siguiente = 1;

  generar(): string {
    return `codigo-${this.siguiente++}`;
  }

  hashear(codigo: string): string {
    return `hash(${codigo})`;
  }
}
