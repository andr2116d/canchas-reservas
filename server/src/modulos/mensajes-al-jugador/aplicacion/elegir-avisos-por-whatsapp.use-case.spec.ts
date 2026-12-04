import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { ElegirAvisosPorWhatsappUseCase } from './elegir-avisos-por-whatsapp.use-case';
import type {
  EstadoDelPermiso,
  PermisoDeWhatsapp,
} from './permiso-de-whatsapp.port';

const AHORA = new Date('2026-12-04T20:00:00Z');

class PermisoEnMemoria implements PermisoDeWhatsapp {
  guardados: (Date | null)[] = [];
  constructor(public estado: EstadoDelPermiso | null) {}
  consultar() {
    return Promise.resolve(this.estado);
  }
  guardar(_: number, desde: Date | null) {
    this.guardados.push(desde);
    if (this.estado) this.estado = { ...this.estado, desde };
    return Promise.resolve();
  }
}

const preparar = (
  estado: EstadoDelPermiso | null = { desde: null, celular: '952298729' },
) => {
  const permiso = new PermisoEnMemoria(estado);
  return {
    permiso,
    caso: new ElegirAvisosPorWhatsappUseCase(permiso, new RelojDePrueba(AHORA)),
  };
};

describe('ElegirAvisosPorWhatsappUseCase', () => {
  it('muestra si acepta y solo el final del celular', async () => {
    const { caso } = preparar();

    expect(await caso.consultar(7)).toEqual({
      acepta: false,
      desde: null,
      celular: '•••••8729',
    });
  });

  it('al aceptar guarda desde ahora; aceptar otra vez conserva la fecha original', async () => {
    const { caso, permiso } = preparar();

    await caso.elegir(7, true);
    await caso.elegir(7, true);

    expect(permiso.guardados).toEqual([AHORA]);
    expect(await caso.consultar(7)).toMatchObject({
      acepta: true,
      desde: AHORA,
    });
  });

  it('retirarlo lo deja sin fecha', async () => {
    const { caso, permiso } = preparar({ desde: AHORA, celular: '952298729' });

    await caso.elegir(7, false);

    expect(permiso.guardados).toEqual([null]);
  });

  it('sin celular en la cuenta no se acepta', async () => {
    const { caso } = preparar({ desde: null, celular: null });

    await expect(caso.elegir(7, true)).rejects.toThrow(
      new ValorInvalidoError(
        'Agrega un celular a la cuenta para recibir WhatsApp.',
      ),
    );
  });

  it('una cuenta que no existe no tiene permiso', async () => {
    const { caso } = preparar(null);

    expect(await caso.consultar(7)).toBeNull();
    await expect(caso.elegir(7, true)).resolves.toBe(false);
  });
});
