import { DocumentoIdentidad } from '../../../src/compartido/dominio/documento-identidad.value-object';
import type {
  IdentidadGuardada,
  Identidades,
  IdentidadValidada,
} from '../../../src/modulos/usuarios/aplicacion/identidades.port';

/** Cuentas de jugador en memoria con lo justo para validar su identidad. */
export class EnMemoriaIdentidades implements Identidades {
  private readonly cuentas = new Map<number, IdentidadGuardada>();
  readonly validaciones = new Map<number, IdentidadValidada>();

  agregar(
    usuarioId: number,
    nombres: string,
    apellidos: string,
    dni: string,
  ): void {
    this.cuentas.set(usuarioId, {
      nombres,
      apellidos,
      documento: DocumentoIdentidad.crear('DNI', dni),
      validadaEn: null,
    });
  }

  buscarJugador(usuarioId: number): Promise<IdentidadGuardada | undefined> {
    return Promise.resolve(this.cuentas.get(usuarioId));
  }

  validar(usuarioId: number, validacion: IdentidadValidada): Promise<boolean> {
    const cuenta = this.cuentas.get(usuarioId);
    if (!cuenta || cuenta.validadaEn) return Promise.resolve(false);
    this.cuentas.set(usuarioId, {
      ...cuenta,
      nombres: validacion.nombres.texto,
      apellidos: validacion.apellidos.texto,
      validadaEn: validacion.validadaEn,
    });
    this.validaciones.set(usuarioId, validacion);
    return Promise.resolve(true);
  }
}
