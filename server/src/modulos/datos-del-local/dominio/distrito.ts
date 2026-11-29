import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

/** Los 11 distritos de la provincia de Trujillo, La Libertad. */
export const DISTRITOS_DE_TRUJILLO = [
  'TRUJILLO',
  'EL_PORVENIR',
  'FLORENCIA_DE_MORA',
  'HUANCHACO',
  'LA_ESPERANZA',
  'LAREDO',
  'MOCHE',
  'POROTO',
  'SALAVERRY',
  'SIMBAL',
  'VICTOR_LARCO_HERRERA',
] as const;

export type Distrito = (typeof DISTRITOS_DE_TRUJILLO)[number];

export const NOMBRE_DEL_DISTRITO: Record<Distrito, string> = {
  TRUJILLO: 'Trujillo',
  EL_PORVENIR: 'El Porvenir',
  FLORENCIA_DE_MORA: 'Florencia de Mora',
  HUANCHACO: 'Huanchaco',
  LA_ESPERANZA: 'La Esperanza',
  LAREDO: 'Laredo',
  MOCHE: 'Moche',
  POROTO: 'Poroto',
  SALAVERRY: 'Salaverry',
  SIMBAL: 'Simbal',
  VICTOR_LARCO_HERRERA: 'Víctor Larco Herrera',
};

export function leerDistrito(valor: string): Distrito {
  const distrito = DISTRITOS_DE_TRUJILLO.find((d) => d === valor);
  if (!distrito) {
    throw new ValorInvalidoError(
      'Elige un distrito de la provincia de Trujillo.',
    );
  }
  return distrito;
}
