import type { EntradaDelLocal } from '../../../src/modulos/datos-del-local/dominio/datos-del-local';

/** Datos válidos del local, con un RUC que cumple su dígito verificador. */
export function unosDatosDelLocal(
  cambios: Partial<EntradaDelLocal> = {},
): EntradaDelLocal {
  return {
    razonSocial: 'Inversiones La Previa S.A.C.',
    ruc: '20131312955',
    direccion: 'Av. América Sur 1234',
    distrito: 'VICTOR_LARCO_HERRERA',
    celular: '987654321',
    fijo: '',
    correo: 'contacto@laprevia.pe',
    ...cambios,
  };
}
