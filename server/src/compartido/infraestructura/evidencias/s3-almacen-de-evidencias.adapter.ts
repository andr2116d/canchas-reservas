import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { AlmacenDeEvidencias } from '../../aplicacion/almacen-de-evidencias.port';
import { cifrarBinario, descifrarBinario } from './cifrado-binario';
import type { ConfiguracionDeEvidencias } from './configuracion-de-evidencias';

interface OpcionesS3 {
  bucket: string;
  claveCifrado: Buffer;
  esLocal: boolean;
}

const contextoDeClave = (clave: string) =>
  `evidencia_de_pago.contenido:${clave}`;

function esNoEncontrado(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const nombre = (error as { name?: string }).name;
  const codigo = (error as { $metadata?: { httpStatusCode?: number } })
    .$metadata?.httpStatusCode;
  return (
    nombre === 'NoSuchKey' ||
    nombre === 'NotFound' ||
    nombre === 'NoSuchBucket' ||
    codigo === 404
  );
}

/** Crea el cliente oficial de AWS S3; usa path-style solo cuando hay un endpoint local compatible. */
export function crearClienteS3(config: ConfiguracionDeEvidencias): S3Client {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: Boolean(config.endpoint),
    credentials: config.credenciales,
  });
}

/**
 * Almacena evidencias de pagos en S3 con doble cifrado: AES-256-GCM en el servidor con la clave
 * como contexto (AAD) y cifrado en reposo AES256 en AWS S3.
 */
export class S3AlmacenDeEvidenciasAdapter implements AlmacenDeEvidencias {
  private bucketListo = false;

  constructor(
    private readonly s3: S3Client,
    private readonly opciones: OpcionesS3,
  ) {}

  async guardar(clave: string, contenido: Buffer): Promise<void> {
    if (this.opciones.esLocal && !this.bucketListo) {
      await this.asegurarBucketLocal();
    }
    const cifrado = cifrarBinario(
      contenido,
      this.opciones.claveCifrado,
      contextoDeClave(clave),
    );
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.opciones.bucket,
        Key: clave,
        Body: cifrado,
        ContentType: 'application/octet-stream',
        ServerSideEncryption: this.opciones.esLocal ? undefined : 'AES256',
      }),
    );
  }

  async leer(clave: string): Promise<Buffer | null> {
    try {
      const respuesta = await this.s3.send(
        new GetObjectCommand({ Bucket: this.opciones.bucket, Key: clave }),
      );
      if (!respuesta.Body) return null;
      const bytes = Buffer.from(await respuesta.Body.transformToByteArray());
      return descifrarBinario(
        bytes,
        this.opciones.claveCifrado,
        contextoDeClave(clave),
      );
    } catch (error) {
      if (esNoEncontrado(error)) return null;
      throw error;
    }
  }

  private async asegurarBucketLocal(): Promise<void> {
    try {
      await this.s3.send(
        new HeadBucketCommand({ Bucket: this.opciones.bucket }),
      );
    } catch (error) {
      if (!esNoEncontrado(error)) throw error;
      try {
        await this.s3.send(
          new CreateBucketCommand({ Bucket: this.opciones.bucket }),
        );
      } catch (alCrear) {
        const nombre = (alCrear as { name?: string })?.name;
        if (
          nombre !== 'BucketAlreadyOwnedByYou' &&
          nombre !== 'BucketAlreadyExists'
        )
          throw alCrear;
      }
    }
    this.bucketListo = true;
  }
}
