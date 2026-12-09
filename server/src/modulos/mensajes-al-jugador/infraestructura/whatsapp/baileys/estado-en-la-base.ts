import type { AlmacenDeLaSesion } from './almacen-de-la-sesion';
import type {
  ClavesDeSignal,
  CredencialesDeWhatsapp,
  ModuloDeBaileys,
} from './piezas-de-baileys';

type Piezas = Pick<ModuloDeBaileys, 'BufferJSON' | 'initAuthCreds' | 'proto'>;

/**
 * El estado de autenticación de Baileys guardado en el almacén, como hace su versión de archivos
 * pero en la base: «creds» y una clave por cada dato de Signal («tipo-id»), en JSON.
 */
export async function estadoEnLaBase(
  almacen: AlmacenDeLaSesion,
  piezas: Piezas,
) {
  const { BufferJSON, initAuthCreds, proto } = piezas;
  const aTexto = (valor: unknown) => JSON.stringify(valor, BufferJSON.replacer);
  const deTexto = (texto: string): unknown =>
    JSON.parse(texto, BufferJSON.reviver);
  const guardadas = await almacen.leer(['creds']);
  const texto = guardadas.get('creds');
  const creds = texto
    ? (deTexto(texto) as CredencialesDeWhatsapp)
    : initAuthCreds();

  const claves: ClavesDeSignal = {
    async get(tipo, ids) {
      const leidas = await almacen.leer(ids.map((id) => `${tipo}-${id}`));
      return Object.fromEntries(
        ids.map((id) => {
          const guardado = leidas.get(`${tipo}-${id}`);
          const valor = guardado ? deTexto(guardado) : undefined;
          return [
            id,
            tipo === 'app-state-sync-key' && valor
              ? proto.Message.AppStateSyncKeyData.fromObject(valor)
              : valor,
          ];
        }),
      );
    },
    async set(datos) {
      const valores = new Map<string, string | null>();
      for (const [tipo, porId] of Object.entries(datos))
        for (const [id, valor] of Object.entries(porId))
          valores.set(`${tipo}-${id}`, valor ? aTexto(valor) : null);
      await almacen.guardar(valores);
    },
  };

  return {
    creds,
    claves,
    guardarCredenciales: () =>
      almacen.guardar(new Map([['creds', aTexto(creds)]])),
  };
}
