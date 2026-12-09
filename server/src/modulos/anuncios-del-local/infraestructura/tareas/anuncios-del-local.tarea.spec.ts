import type { AnunciarEnElLocalUseCase } from '../../aplicacion/anunciar-en-el-local.use-case';
import { AnunciosDelLocalTarea } from './anuncios-del-local.tarea';

function preparar(encendido = true) {
  let avisar: (contenido: string) => void = () => undefined;
  const escucha = {
    escuchando: false,
    escuchar: jest.fn((alAvisar: (contenido: string) => void) => {
      avisar = alAvisar;
      escucha.escuchando = true;
      return Promise.resolve();
    }),
    dejarDeEscuchar: jest.fn(() => Promise.resolve()),
  };
  const anunciar = { ejecutar: jest.fn(() => Promise.resolve()) };
  const tarea = new AnunciosDelLocalTarea(
    anunciar as unknown as AnunciarEnElLocalUseCase,
    { encendido, anunciar: () => Promise.resolve() },
    escucha,
  );
  return { tarea, escucha, anunciar, avisar: () => avisar('') };
}

describe('AnunciosDelLocalTarea', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('varios cambios seguidos de las reservas se anuncian en una sola vuelta', async () => {
    const { tarea, anunciar, avisar } = preparar();
    await tarea.onApplicationBootstrap();

    avisar();
    avisar();
    avisar();
    await jest.advanceTimersByTimeAsync(1_000);

    expect(anunciar.ejecutar).toHaveBeenCalledTimes(1);
  });

  it('con el altavoz apagado no escucha la base ni anuncia', async () => {
    const { tarea, escucha, anunciar } = preparar(false);

    await tarea.onApplicationBootstrap();
    await tarea.ejecutar();

    expect(escucha.escuchar).not.toHaveBeenCalled();
    expect(anunciar.ejecutar).not.toHaveBeenCalled();
  });

  it('una vuelta no empieza mientras la anterior sigue', async () => {
    const { tarea, anunciar } = preparar();
    let terminar: () => void = () => undefined;
    anunciar.ejecutar.mockImplementationOnce(
      () => new Promise<void>((listo) => (terminar = listo)),
    );

    const primera = tarea.ejecutar();
    await tarea.ejecutar();
    terminar();
    await primera;

    expect(anunciar.ejecutar).toHaveBeenCalledTimes(1);
  });
});
