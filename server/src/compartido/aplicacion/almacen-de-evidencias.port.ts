export const ALMACEN_DE_EVIDENCIAS = Symbol('ALMACEN_DE_EVIDENCIAS');

/** Puerto para guardar y leer evidencias binarias (capturas de pago) cifradas en almacenamiento S3. */
export interface AlmacenDeEvidencias {
  guardar(clave: string, contenido: Buffer): Promise<void>;
  leer(clave: string): Promise<Buffer | null>;
}
