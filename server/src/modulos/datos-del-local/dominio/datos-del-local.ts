import { Celular } from '../../../compartido/dominio/celular.value-object';
import { Correo } from '../../../compartido/dominio/correo.value-object';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { Direccion } from './direccion.value-object';
import { type Distrito, leerDistrito, NOMBRE_DEL_DISTRITO } from './distrito';
import { RazonSocial } from './razon-social.value-object';
import { Ruc } from './ruc.value-object';
import { TelefonoFijo } from './telefono-fijo.value-object';

/** Lo que llega para guardar: cada dato como texto; un teléfono vacío es que no hay. */
export interface EntradaDelLocal {
  razonSocial: string;
  ruc: string;
  direccion: string;
  distrito: string;
  celular: string;
  fijo: string;
  correo: string;
}

/** Los datos ya validados, como texto, para guardarlos o mostrarlos. */
export interface DatosPlanosDelLocal {
  razonSocial: string;
  ruc: string;
  direccion: string;
  distrito: Distrito;
  celular: string | null;
  fijo: string | null;
  correo: string;
}

export type CampoDelLocal = keyof DatosPlanosDelLocal;

const CAMPOS: CampoDelLocal[] = [
  'razonSocial',
  'ruc',
  'direccion',
  'distrito',
  'celular',
  'fijo',
  'correo',
];

/** Un teléfono opcional: vacío no es un error, es que el local no lo tiene. */
function opcional<T>(
  texto: string,
  crear: (valor: string) => T,
): () => T | null {
  return () => (texto.trim() === '' ? null : crear(texto));
}

/**
 * Identidad del local que se muestra al público y en cada hoja de reclamación: razón social,
 * RUC, dirección con su distrito, al menos un teléfono y un correo (Ley 29571, arts. 2 y 4).
 */
export class DatosDelLocal {
  private constructor(private readonly datos: DatosPlanosDelLocal) {}

  static crear(entrada: EntradaDelLocal): DatosDelLocal {
    const leidos = validarCampos({
      razonSocial: () => RazonSocial.crear(entrada.razonSocial).texto,
      ruc: () => Ruc.crear(entrada.ruc).numero,
      direccion: () => Direccion.crear(entrada.direccion).texto,
      distrito: () => leerDistrito(entrada.distrito),
      celular: opcional(
        entrada.celular,
        (valor) => Celular.crear(valor).numero,
      ),
      fijo: opcional(entrada.fijo, (valor) => TelefonoFijo.crear(valor).numero),
      correo: () => Correo.crear(entrada.correo).direccion,
    });
    if (leidos.celular === null && leidos.fijo === null) {
      throw new ReglaInvalidaError({
        celular: 'Ingresa al menos un teléfono: celular o fijo.',
      });
    }
    return new DatosDelLocal(leidos);
  }

  /** Reconstruye datos ya guardados, que se validaron al guardarse. */
  static restaurar(datos: DatosPlanosDelLocal): DatosDelLocal {
    return new DatosDelLocal({ ...datos });
  }

  plano(): DatosPlanosDelLocal {
    return { ...this.datos };
  }

  direccionCompleta(): string {
    return `${this.datos.direccion}, ${NOMBRE_DEL_DISTRITO[this.datos.distrito]}, Trujillo, La Libertad`;
  }

  /** Los campos que difieren de la versión anterior; sin anterior, los que tienen valor. */
  camposQueCambian(anterior: DatosDelLocal | undefined): CampoDelLocal[] {
    return CAMPOS.filter(
      (campo) => this.datos[campo] !== (anterior?.datos[campo] ?? null),
    );
  }
}
