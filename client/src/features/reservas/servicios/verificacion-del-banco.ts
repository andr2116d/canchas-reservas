/** Lo que el banco devuelve al verificar la tarjeta, para volver a pedir el cobro. */
export interface AutenticacionDelBanco {
  eci: string;
  xid: string;
  cavv: string;
  protocolVersion: string;
  directoryServerTransactionId: string;
}

/** La biblioteca de verificación del banco (3DS) de Culqi, como la documenta. */
interface Culqi3DS {
  publicKey: string;
  settings?: { charge: { totalAmount: number; returnUrl: string; currency: "PEN" }; card: { email: string } };
  options?: { showModal: boolean; showLoading: boolean; showIcon: boolean; style: { btnColor: string; btnTextColor: string } };
  generateDevice(): Promise<string | null>;
  initAuthentication(token: string): Promise<void>;
  reset(): void;
}

declare global {
  interface Window {
    Culqi3DS?: Culqi3DS;
  }
}

export type ResultadoDeLaVerificacion = { tipo: "verificada"; autenticacion: AutenticacionDelBanco } | { tipo: "error"; mensaje: string };

export const BIBLIOTECA_3DS = "https://3ds.culqi.com";
export const RUTA_DE_VUELTA_DEL_BANCO = "/verificacion-del-banco";
const NO_VERIFICADA = "Tu banco no pudo verificar la tarjeta. No se cobró nada: prueba otra vez o con otra tarjeta.";
const SIN_BIBLIOTECA = "No pudimos abrir la verificación de tu banco. Revisa tu conexión y vuelve a intentarlo.";
// Lo que se espera a que quien paga termine con su banco; el token vence a los 5 minutos.
const ESPERA_MAXIMA = 5 * 60_000;
const CAMPOS: (keyof AutenticacionDelBanco)[] = ["eci", "xid", "cavv", "protocolVersion", "directoryServerTransactionId"];

let cargando: Promise<Culqi3DS> | undefined;

/** Carga la biblioteca una sola vez por página y le da la llave pública. */
export function cargarBiblioteca(llavePublica: string): Promise<Culqi3DS> {
  cargando ??= new Promise<Culqi3DS>((resolver, rechazar) => {
    const script = document.createElement("script");
    script.src = BIBLIOTECA_3DS;
    script.async = true;
    script.onload = () => (window.Culqi3DS ? resolver(window.Culqi3DS) : rechazar(new Error(SIN_BIBLIOTECA)));
    script.onerror = () => rechazar(new Error(SIN_BIBLIOTECA));
    document.body.append(script);
  }).catch((error: unknown) => {
    cargando = undefined;
    throw error;
  });
  return cargando.then((biblioteca) => {
    biblioteca.publicKey = llavePublica;
    return biblioteca;
  });
}

/** La huella del dispositivo que pide el banco; si no se puede generar, el pago sigue sin ella. */
export async function huellaDelDispositivo(llavePublica: string): Promise<string | undefined> {
  try {
    const huella = await (await cargarBiblioteca(llavePublica)).generateDevice();
    return huella && /^[A-Za-z0-9-]{1,100}$/.test(huella) ? huella : undefined;
  } catch {
    return undefined;
  }
}

function leerAutenticacion(valor: unknown): AutenticacionDelBanco | undefined {
  if (!valor || typeof valor !== "object") return undefined;
  const datos = valor as Record<string, unknown>;
  const completa = CAMPOS.every((campo) => typeof datos[campo] === "string" || datos[campo] === undefined);
  if (!completa || typeof datos.cavv !== "string") return undefined;
  return Object.fromEntries(CAMPOS.map((campo) => [campo, String(datos[campo] ?? "")])) as unknown as AutenticacionDelBanco;
}

/** Espera la respuesta que la biblioteca envía a esta misma página; `terminar` la corta antes. */
function esperarRespuesta() {
  let terminar: (resultado: ResultadoDeLaVerificacion) => void = () => undefined;
  const respuesta = new Promise<ResultadoDeLaVerificacion>((resolver) => {
    const alRecibir = (evento: MessageEvent) => {
      if (evento.origin !== window.location.origin || !evento.data || typeof evento.data !== "object") return;
      const { parameters3DS, error } = evento.data as { parameters3DS?: unknown; error?: unknown };
      const autenticacion = leerAutenticacion(parameters3DS);
      if (autenticacion) terminar({ tipo: "verificada", autenticacion });
      else if (parameters3DS || error) terminar({ tipo: "error", mensaje: NO_VERIFICADA });
    };
    const plazo = setTimeout(() => terminar({ tipo: "error", mensaje: NO_VERIFICADA }), ESPERA_MAXIMA);
    terminar = (resultado) => {
      window.removeEventListener("message", alRecibir);
      clearTimeout(plazo);
      resolver(resultado);
    };
    window.addEventListener("message", alRecibir);
  });
  return { respuesta, terminar: (resultado: ResultadoDeLaVerificacion) => terminar(resultado) };
}

/** Abre la verificación del banco para el token de la tarjeta y espera su resultado. */
export async function verificarConElBanco(
  llavePublica: string,
  pedido: { token: string; centimos: number; correo: string },
): Promise<ResultadoDeLaVerificacion> {
  let biblioteca: Culqi3DS;
  try {
    biblioteca = await cargarBiblioteca(llavePublica);
  } catch {
    return { tipo: "error", mensaje: SIN_BIBLIOTECA };
  }
  biblioteca.reset();
  // La ventana del banco vuelve a una ruta que se deja mostrar en un iframe del mismo sitio.
  const returnUrl = `${window.location.origin}${RUTA_DE_VUELTA_DEL_BANCO}`;
  biblioteca.settings = { charge: { totalAmount: pedido.centimos, returnUrl, currency: "PEN" }, card: { email: pedido.correo } };
  biblioteca.options = { showModal: false, showLoading: true, showIcon: false, style: { btnColor: "#17573f", btnTextColor: "#fbfcf8" } };
  const { respuesta, terminar } = esperarRespuesta();
  await biblioteca.initAuthentication(pedido.token).catch(() => terminar({ tipo: "error", mensaje: SIN_BIBLIOTECA }));
  return respuesta;
}
