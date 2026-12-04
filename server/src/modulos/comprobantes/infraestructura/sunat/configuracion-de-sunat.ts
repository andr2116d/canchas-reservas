// El servicio de pruebas de SUNAT para facturas, boletas y notas (orientacion.sunat.gob.pe, «Pautas
// servicio BETA»): se entra con el RUC y MODDATOS, sin certificado registrado.
const URL_DE_PRUEBAS =
  'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService';
const USUARIO_DE_PRUEBAS = 'MODDATOS';

export interface ConfiguracionDeSunat {
  entorno: 'PRUEBAS' | 'PRODUCCION';
  url: string;
  usuarioSol: string;
  claveSol: string;
  certificado: string;
  llavePrivada: string;
}

type Entorno = Record<string, string | undefined>;

const pem = (valor: string | undefined) =>
  valor?.trim().replaceAll('\\n', '\n') || undefined;

function exigir(entorno: Entorno, nombre: string): string {
  const valor = entorno[nombre]?.trim();
  if (!valor)
    throw new Error(`Falta ${nombre} para enviar comprobantes a SUNAT.`);
  return valor;
}

function leerEntorno(entorno: Entorno): 'PRUEBAS' | 'PRODUCCION' {
  const valor = entorno.SUNAT_ENTORNO?.trim();
  if (!valor) {
    if (entorno.NODE_ENV === 'production')
      throw new Error(
        'En producción SUNAT_ENTORNO es obligatorio: «pruebas» o «produccion».',
      );
    return 'PRUEBAS';
  }
  if (valor === 'pruebas') return 'PRUEBAS';
  if (valor === 'produccion') return 'PRODUCCION';
  throw new Error('SUNAT_ENTORNO debe ser «pruebas» o «produccion».');
}

/**
 * Dónde y con qué se emiten los comprobantes. Sin certificado, fuera de producción no se emiten;
 * en producción el certificado y el entorno son obligatorios.
 */
export function leerConfiguracionDeSunat(
  entorno: Entorno,
): ConfiguracionDeSunat | null {
  const certificado = pem(entorno.SUNAT_CERTIFICADO);
  const llavePrivada = pem(entorno.SUNAT_LLAVE_PRIVADA);
  if (!certificado || !llavePrivada) {
    if (entorno.NODE_ENV === 'production')
      throw new Error(
        'En producción SUNAT_CERTIFICADO y SUNAT_LLAVE_PRIVADA son obligatorios.',
      );
    if (entorno.SUNAT_ENTORNO) leerEntorno(entorno);
    return null;
  }
  const tipo = leerEntorno(entorno);
  if (tipo === 'PRUEBAS')
    return {
      entorno: tipo,
      url: URL_DE_PRUEBAS,
      usuarioSol: USUARIO_DE_PRUEBAS,
      claveSol: USUARIO_DE_PRUEBAS,
      certificado,
      llavePrivada,
    };
  return {
    entorno: tipo,
    url: exigir(entorno, 'SUNAT_URL_DE_ENVIO'),
    usuarioSol: exigir(entorno, 'SUNAT_USUARIO_SOL'),
    claveSol: exigir(entorno, 'SUNAT_CLAVE_SOL'),
    certificado,
    llavePrivada,
  };
}
