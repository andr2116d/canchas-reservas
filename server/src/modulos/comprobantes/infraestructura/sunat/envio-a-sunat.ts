import JSZip from 'jszip';
import type { RespuestaDeSunat } from '../../aplicacion/sunat.port';

export type { RespuestaDeSunat } from '../../aplicacion/sunat.port';

/** Dónde y con qué usuario y clave SOL se envía a SUNAT (en el servicio de pruebas, RUC + MODDATOS). */
export interface CredencialesDeSunat {
  url: string;
  usuario: string;
  clave: string;
}

const ESPERA = 30_000;
// Del 2000 al 3999, errores que generan rechazo; del 4000 en adelante, observaciones.
const esRechazo = (codigo: number) => codigo >= 2000 && codigo < 4000;

const escapar = (valor: string) =>
  valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

async function sobreDeEnvio(
  nombre: string,
  xml: string,
  credenciales: CredencialesDeSunat,
) {
  const zip = new JSZip();
  zip.file(`${nombre}.xml`, xml);
  const contenido = (
    await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
  ).toString('base64');
  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><soapenv:Header><wsse:Security><wsse:UsernameToken><wsse:Username>${escapar(credenciales.usuario)}</wsse:Username><wsse:Password>${escapar(credenciales.clave)}</wsse:Password></wsse:UsernameToken></wsse:Security></soapenv:Header><soapenv:Body><ser:sendBill><fileName>${escapar(nombre)}.zip</fileName><contentFile>${contenido}</contentFile></ser:sendBill></soapenv:Body></soapenv:Envelope>`;
}

const leer = (xml: string, etiqueta: string) =>
  new RegExp(`<(?:[\\w-]+:)?${etiqueta}[^>]*>([^<]*)<`)
    .exec(xml)?.[1]
    ?.trim() ?? '';

async function leerCdr(respuesta: string): Promise<RespuestaDeSunat> {
  const zip = await JSZip.loadAsync(
    Buffer.from(leer(respuesta, 'applicationResponse'), 'base64'),
  );
  const archivo = Object.values(zip.files).find(
    (uno) => !uno.dir && /\.xml$/i.test(uno.name),
  );
  if (!archivo)
    return {
      tipo: 'EXCEPCION',
      codigo: null,
      descripcion: 'SUNAT respondió sin constancia.',
    };
  const cdr = await archivo.async('string');
  const codigo = leer(cdr, 'ResponseCode');
  const descripcion = leer(cdr, 'Description');
  if (esRechazo(Number(codigo)))
    return { tipo: 'RECHAZADO', codigo, descripcion, cdr };
  const observaciones = [
    ...cdr.matchAll(/<(?:[\w-]+:)?Note[^>]*>([^<]*)</g),
  ].map(([, nota]) => nota.trim());
  return { tipo: 'ACEPTADO', codigo, descripcion, observaciones, cdr };
}

/** Envía el comprobante firmado a SUNAT con sendBill y lee su respuesta. Nunca lanza un error. */
export async function enviarASunat(
  nombre: string,
  xml: string,
  credenciales: CredencialesDeSunat,
  pedirHttp: typeof fetch = fetch,
): Promise<RespuestaDeSunat> {
  try {
    const respuesta = await pedirHttp(credenciales.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml;charset=UTF-8',
        SOAPAction: 'urn:sendBill',
      },
      body: await sobreDeEnvio(nombre, xml, credenciales),
      signal: AbortSignal.timeout(ESPERA),
    });
    const texto = await respuesta.text();
    if (texto.includes('applicationResponse')) return await leerCdr(texto);
    const codigo = /faultcode>[^<.]*\.?(\d+)?</.exec(texto)?.[1] ?? null;
    const descripcion =
      leer(texto, 'faultstring') || `SUNAT respondió ${respuesta.status}.`;
    return { tipo: 'EXCEPCION', codigo, descripcion };
  } catch {
    return {
      tipo: 'EXCEPCION',
      codigo: null,
      descripcion: 'SUNAT no respondió.',
    };
  }
}
