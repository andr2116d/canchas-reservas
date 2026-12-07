import type { AltavozDelLocal } from '../../../src/modulos/anuncios-del-local/aplicacion/altavoz-del-local.port';
import type {
  AnunciosDelLocal,
  TurnoConSusDatos,
} from '../../../src/modulos/anuncios-del-local/aplicacion/anuncios-del-local.port';

const INTENTOS_MAXIMOS = 3;

/** Turnos y registro de anuncios en memoria, con la misma regla de reclamo que la base. */
export class AnunciosEnMemoria implements AnunciosDelLocal {
  readonly registro = new Map<string, { estado: string; intentos: number }>();

  constructor(public turnos: TurnoConSusDatos[] = []) {}

  turnosRecientes(): Promise<TurnoConSusDatos[]> {
    return Promise.resolve(this.turnos);
  }

  reclamar(clave: string): Promise<boolean> {
    const actual = this.registro.get(clave);
    if (!actual) {
      this.registro.set(clave, { estado: 'ENVIANDO', intentos: 1 });
      return Promise.resolve(true);
    }
    if (actual.estado !== 'FALLIDO' || actual.intentos >= INTENTOS_MAXIMOS)
      return Promise.resolve(false);
    this.registro.set(clave, {
      estado: 'ENVIANDO',
      intentos: actual.intentos + 1,
    });
    return Promise.resolve(true);
  }

  marcar(clave: string, resultado: 'ENVIADO' | 'FALLIDO'): Promise<void> {
    const actual = this.registro.get(clave);
    if (actual) actual.estado = resultado;
    return Promise.resolve();
  }
}

/** Altavoz que anota lo que dice; `falla` hace que rechace cada anuncio. */
export class AltavozDePrueba implements AltavozDelLocal {
  readonly dichos: string[] = [];
  falla = false;

  constructor(readonly encendido = true) {}

  anunciar(texto: string): Promise<void> {
    if (this.falla) return Promise.reject(new Error('Sin conexión'));
    this.dichos.push(texto);
    return Promise.resolve();
  }
}
