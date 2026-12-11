import { randomBytes } from 'node:crypto';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { S3AlmacenDeEvidenciasAdapter } from './s3-almacen-de-evidencias.adapter';

function clienteFalso() {
  const objetos = new Map<string, Buffer>();
  let bucketExiste = true;
  const comandos: unknown[] = [];
  const cliente = {
    send: jest.fn(async (comando: unknown) => {
      comandos.push(comando);
      if (comando instanceof HeadBucketCommand) {
        if (!bucketExiste) {
          const error = new Error('NotFound');
          error.name = 'NotFound';
          throw error;
        }
        return {};
      }
      if (comando instanceof CreateBucketCommand) {
        bucketExiste = true;
        return {};
      }
      if (comando instanceof PutObjectCommand) {
        objetos.set(
          String(comando.input.Key),
          Buffer.from(comando.input.Body as Uint8Array),
        );
        return {};
      }
      if (comando instanceof GetObjectCommand) {
        const datos = objetos.get(String(comando.input.Key));
        if (!datos) {
          const error = new Error('NoSuchKey');
          error.name = 'NoSuchKey';
          throw error;
        }
        return {
          Body: {
            transformToByteArray: async () => new Uint8Array(datos),
          },
        };
      }
      throw new Error('Comando no esperado');
    }),
  } as unknown as S3Client;
  return {
    cliente,
    objetos,
    comandos,
    sinBucket: () => {
      bucketExiste = false;
    },
  };
}

describe('S3AlmacenDeEvidenciasAdapter', () => {
  const claveCifrado = randomBytes(32);

  it('cifra los bytes antes de subir a S3 con SSE AES256 y los descifra al leer', async () => {
    const { cliente, objetos, comandos } = clienteFalso();
    const almacen = new S3AlmacenDeEvidenciasAdapter(cliente, {
      bucket: 'laprevia-evidencias',
      claveCifrado,
      esLocal: false,
    });
    const imagen = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

    await almacen.guardar('evidencias/2026/12/prueba.enc', imagen);

    const guardado = objetos.get('evidencias/2026/12/prueba.enc');
    expect(guardado).toBeDefined();
    expect(guardado!.equals(imagen)).toBe(false);
    expect(guardado!.subarray(0, 4).toString('ascii')).toBe('LPE2');
    const put = comandos.find((c) => c instanceof PutObjectCommand);
    expect(put?.input.ServerSideEncryption).toBe('AES256');
    expect(await almacen.leer('evidencias/2026/12/prueba.enc')).toEqual(imagen);
  });

  it('devuelve null cuando el objeto no existe en S3', async () => {
    const { cliente } = clienteFalso();
    const almacen = new S3AlmacenDeEvidenciasAdapter(cliente, {
      bucket: 'laprevia-evidencias',
      claveCifrado,
      esLocal: false,
    });

    expect(await almacen.leer('evidencias/no-existe.enc')).toBeNull();
  });

  it('en entorno local crea el bucket si aún no existe antes de subir', async () => {
    const { cliente, comandos, sinBucket } = clienteFalso();
    sinBucket();
    const almacen = new S3AlmacenDeEvidenciasAdapter(cliente, {
      bucket: 'laprevia-evidencias',
      claveCifrado,
      esLocal: true,
    });

    await almacen.guardar('evidencias/2026/12/a.enc', Buffer.from('hola'));

    expect(comandos.some((c) => c instanceof CreateBucketCommand)).toBe(true);
  });
});
