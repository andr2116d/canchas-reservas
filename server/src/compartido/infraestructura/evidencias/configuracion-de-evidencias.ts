import {
  type Entorno,
  esEntornoLocal,
  exigir,
} from '../configuracion/configuracion';

export interface ConfiguracionDeEvidencias {
  bucket: string;
  region: string;
  endpoint?: string;
  credenciales?: { accessKeyId: string; secretAccessKey: string };
  esLocal: boolean;
}

const BUCKET_LOCAL = 'laprevia-evidencias';
const REGION_POR_DEFECTO = 'us-east-1';
const ENDPOINT_LOCAL = 'http://localhost:9000';
const ACCESO_LOCAL = 'laprevia';
const SECRETO_LOCAL = 'laprevia123';

/** Lee la configuración de S3 para evidencias: obligatoria en producción, local contra RustFS fuera de ella. */
export function leerConfiguracionDeEvidencias(
  entorno: Entorno,
): ConfiguracionDeEvidencias {
  const esLocal = esEntornoLocal(entorno);
  const bucket = esLocal
    ? entorno.EVIDENCIAS_S3_BUCKET?.trim() || BUCKET_LOCAL
    : exigir(entorno, 'EVIDENCIAS_S3_BUCKET');
  const region = entorno.EVIDENCIAS_S3_REGION?.trim() || REGION_POR_DEFECTO;
  const endpoint =
    entorno.EVIDENCIAS_S3_ENDPOINT?.trim() ||
    (esLocal ? ENDPOINT_LOCAL : undefined);
  if (!esLocal && endpoint && !endpoint.startsWith('https://')) {
    throw new Error('EVIDENCIAS_S3_ENDPOINT debe usar HTTPS en producción.');
  }
  const claveAcceso =
    entorno.EVIDENCIAS_S3_CLAVE_ACCESO?.trim() ||
    (esLocal ? ACCESO_LOCAL : undefined);
  const claveSecreta =
    entorno.EVIDENCIAS_S3_CLAVE_SECRETA?.trim() ||
    (esLocal ? SECRETO_LOCAL : undefined);
  return {
    bucket,
    region,
    endpoint,
    credenciales:
      claveAcceso && claveSecreta
        ? { accessKeyId: claveAcceso, secretAccessKey: claveSecreta }
        : undefined,
    esLocal,
  };
}
