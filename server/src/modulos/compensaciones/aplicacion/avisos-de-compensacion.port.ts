export const AVISOS_DE_COMPENSACION = Symbol('AVISOS_DE_COMPENSACION');

/** Avisa al titular lo que se registró de su compensación. Si el aviso falla, lo registrado sigue. */
export interface AvisosDeCompensacion {
  devolucionRegistrada(codigo: string, titularId: number): Promise<void>;
  creditoHabilitado(codigo: string, titularId: number): Promise<void>;
}
