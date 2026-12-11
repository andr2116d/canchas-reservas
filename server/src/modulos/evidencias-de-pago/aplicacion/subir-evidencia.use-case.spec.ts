import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { SubirEvidenciaUseCase } from './subir-evidencia.use-case';
import type { EvidenciasDePagoRepository } from '../dominio/evidencia-de-pago.repository';

const PNG_BASE64 = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(256, 7),
]).toString('base64');

describe('SubirEvidenciaUseCase', () => {
  const ahora = new Date('2026-12-11T15:00:00Z');

  function crear(yaUsada = false) {
    const guardar = jest.fn().mockResolvedValue(undefined);
    const crearPendiente = jest.fn().mockResolvedValue({ id: 42 });
    const almacen = { guardar, leer: jest.fn().mockResolvedValue(null) };
    const repo: EvidenciasDePagoRepository = {
      existeAsociadaConSha256: jest.fn().mockResolvedValue(yaUsada),
      crearPendiente,
      buscarPorPago: jest.fn().mockResolvedValue(null),
    };
    const caso = new SubirEvidenciaUseCase(
      repo,
      almacen,
      new RelojDePrueba(ahora),
    );
    return { caso, guardar, crearPendiente };
  }

  it('valida la imagen, la sube a S3 bajo evidencias/AAAA/MM/ y registra la evidencia pendiente', async () => {
    const { caso, guardar, crearPendiente } = crear(false);

    const resultado = await caso.ejecutar(7, PNG_BASE64);

    expect(resultado).toMatchObject({
      id: 42,
      mime: 'image/png',
      tamanoBytes: 264,
    });
    expect(guardar).toHaveBeenCalledWith(
      expect.stringMatching(/^evidencias\/2026\/12\/[0-9a-f-]+\.enc$/),
      expect.any(Buffer),
    );
    expect(crearPendiente).toHaveBeenCalledWith(
      expect.objectContaining({
        subidaPorId: 7,
        mime: 'image/png',
        tamanoBytes: 264,
        expiraEn: new Date('2026-12-11T15:30:00Z'),
      }),
    );
  });

  it('rechaza con 409 una captura cuya huella SHA-256 ya fue usada en otro cobro', async () => {
    const { caso, guardar, crearPendiente } = crear(true);

    await expect(caso.ejecutar(7, PNG_BASE64)).rejects.toThrow(ConflictoError);
    expect(guardar).not.toHaveBeenCalled();
    expect(crearPendiente).not.toHaveBeenCalled();
  });
});
