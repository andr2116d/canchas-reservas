export const ALMACEN_DE_LA_SESION_DE_WHATSAPP = Symbol(
  'ALMACEN_DE_LA_SESION_DE_WHATSAPP',
);

/** Donde se guarda la sesión del número vinculado: cada clave con su valor en texto. */
export interface AlmacenDeLaSesion {
  leer(claves: string[]): Promise<Map<string, string>>;
  /** Un valor `null` borra la clave. */
  guardar(valores: Map<string, string | null>): Promise<void>;
  borrarTodo(): Promise<void>;
}
