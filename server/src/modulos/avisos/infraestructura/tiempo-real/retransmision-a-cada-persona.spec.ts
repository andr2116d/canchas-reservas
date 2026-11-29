import type { EscuchaDeCanal } from '../../../../compartido/infraestructura/tiempo-real/postgres-escucha';
import { RetransmisionACadaPersona } from './retransmision-a-cada-persona';

function preparar() {
  let anunciar: (contenido: string) => void = () => undefined;
  const dejarDeEscuchar = jest.fn(() => Promise.resolve());
  const escucha: EscuchaDeCanal = {
    escuchar: (alAnunciar: (contenido: string) => void) => {
      anunciar = alAnunciar;
      return Promise.resolve();
    },
    dejarDeEscuchar,
  };
  const gateway = { avisarA: jest.fn(), avisarATodos: jest.fn() };
  const retransmision = new RetransmisionACadaPersona(
    escucha,
    gateway,
    'reservas',
  );
  return {
    retransmision,
    gateway,
    dejarDeEscuchar,
    anunciar: (contenido: string) => anunciar(contenido),
  };
}

describe('Retransmisión a cada persona', () => {
  it('lleva el evento a la persona cuyo id anuncia la base', async () => {
    const { retransmision, gateway, anunciar } = preparar();
    await retransmision.onApplicationBootstrap();

    anunciar('7');

    expect(gateway.avisarA).toHaveBeenCalledWith(7, 'reservas');
    expect(gateway.avisarATodos).not.toHaveBeenCalled();
  });

  it.each(['', 'abc', '-3', '1.5'])(
    'un anuncio sin id válido (%s) avisa a todos',
    async (contenido) => {
      const { retransmision, gateway, anunciar } = preparar();
      await retransmision.onApplicationBootstrap();

      anunciar(contenido);

      expect(gateway.avisarATodos).toHaveBeenCalledWith('reservas');
      expect(gateway.avisarA).not.toHaveBeenCalled();
    },
  );

  it('deja de escuchar al cerrarse', async () => {
    const { retransmision, dejarDeEscuchar } = preparar();

    await retransmision.onModuleDestroy();

    expect(dejarDeEscuchar).toHaveBeenCalled();
  });
});
