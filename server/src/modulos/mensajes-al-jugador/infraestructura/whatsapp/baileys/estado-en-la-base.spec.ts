import {
  AlmacenEnMemoria,
  baileysFalso,
} from '../../../../../../test/mensajes-al-jugador/dobles/baileys-falso';
import { estadoEnLaBase } from './estado-en-la-base';

describe('estadoEnLaBase', () => {
  const { modulo } = baileysFalso();

  it('sin sesión guardada empieza con credenciales nuevas', async () => {
    const estado = await estadoEnLaBase(new AlmacenEnMemoria(), modulo);

    expect(estado.creds).toEqual({ registered: false, clave: 'nueva' });
  });

  it('guarda las credenciales y cada clave de Signal, y las vuelve a leer', async () => {
    const almacen = new AlmacenEnMemoria();
    const estado = await estadoEnLaBase(almacen, modulo);
    estado.creds.registered = true;

    await estado.guardarCredenciales();
    await estado.claves.set({
      session: { '519@s': { a: 1 }, '518@s': { b: 2 } },
    });
    const leido = await estadoEnLaBase(almacen, modulo);

    expect(leido.creds.registered).toBe(true);
    expect(await leido.claves.get('session', ['519@s', '517@s'])).toEqual({
      '519@s': { a: 1 },
      '517@s': undefined,
    });
  });

  it('una clave sin valor se borra', async () => {
    const almacen = new AlmacenEnMemoria();
    const estado = await estadoEnLaBase(almacen, modulo);
    await estado.claves.set({ 'pre-key': { '1': { k: 1 } } });

    await estado.claves.set({ 'pre-key': { '1': null } });

    expect(almacen.valores.has('pre-key-1')).toBe(false);
  });
});
