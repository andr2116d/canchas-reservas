export const GENERADOR_DE_CODIGO_DE_RECUPERACION = Symbol(
  'GENERADOR_DE_CODIGO_DE_RECUPERACION',
);

/** Crea los códigos de los enlaces de recuperación y el hash con el que se guardan. */
export interface GeneradorDeCodigoDeRecuperacion {
  generar(): string;

  hashear(codigo: string): string;
}
