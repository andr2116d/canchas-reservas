import {
  enLima,
  JUGADOR,
  prepararReservas,
  unPedido,
  unTurnoLibre,
} from '../../../../test/reservas/fabricas/local-de-reservas';
import { TurnoNoDisponibleError } from '../dominio/turno-no-disponible.error';
import { TurnosPendientesError } from '../dominio/turnos-pendientes.error';

/** El turno de la Cancha 1 el sábado 28 desde `desde`, de una hora, con su precio y su adelanto al 50 %. */
const elTurnoDe = (desde: string, precio = '80.00', libre = true) => {
  const hasta = `${String(Number(desde.slice(0, 2)) + 1).padStart(2, '0')}:00`;
  return unTurnoLibre({
    desde,
    hasta,
    inicio: enLima('2026-11-28', desde),
    fin: enLima('2026-11-28', hasta),
    precio,
    adelanto: {
      monto: (Math.floor(Number(precio) * 5) / 10).toFixed(2),
      porcentaje: 50,
    },
    libre,
  });
};

/** Local de 19:00 a 23:00 en la Cancha 1: cuatro turnos de una hora. */
function conCuatroTurnos(
  precios = ['80.00', '80.00', '80.00', '80.00'],
  ahora = enLima('2026-11-27', '10:00'),
) {
  const local = prepararReservas({
    ahora,
    codigos: ['7K3Q9X', 'AB2CDE', 'FG3HJK'],
  });
  local.turnos.turnos.length = 0;
  ['19:00', '20:00', '21:00', '22:00'].forEach((desde, i) =>
    local.turnos.turnos.push(elTurnoDe(desde, precios[i])),
  );
  return local;
}

describe('Reservar varios turnos seguidos', () => {
  it('separa los turnos pedidos en una sola reserva: su horario, la suma de precios y el adelanto del total', async () => {
    const { reservar, reservas } = conCuatroTurnos();

    const separada = await reservar.ejecutar(
      unPedido({ turnos: 3, precio: '240.00', adelanto: '120.00' }),
    );

    expect(separada.estado).toBe('PENDIENTE_DE_PAGO');
    const [guardada] = reservas.reservas;
    expect(guardada).toMatchObject({
      inicio: enLima('2026-11-28', '19:00'),
      fin: enLima('2026-11-28', '22:00'),
      porcentajeDeAdelanto: 50,
    });
    expect(guardada.precio.enSoles()).toBe('240.00');
    expect(guardada.adelanto.enSoles()).toBe('120.00');
    expect(
      guardada.turnos.map((t) => [
        t.inicio.toISOString(),
        t.precio.enSoles(),
        t.adelanto.enSoles(),
      ]),
    ).toEqual([
      [enLima('2026-11-28', '19:00').toISOString(), '80.00', '40.00'],
      [enLima('2026-11-28', '20:00').toISOString(), '80.00', '40.00'],
      [enLima('2026-11-28', '21:00').toISOString(), '80.00', '40.00'],
    ]);
  });

  it('el adelanto es el porcentaje del total redondeado una sola vez y se reparte en proporción al precio', async () => {
    const { reservar, reservas } = conCuatroTurnos([
      '60.00',
      '80.00',
      '80.00',
      '80.00',
    ]);

    await reservar.ejecutar(
      unPedido({ turnos: 2, precio: '140.00', adelanto: '70.00' }),
    );

    const [guardada] = reservas.reservas;
    expect(guardada.adelanto.enSoles()).toBe('70.00');
    expect(guardada.turnos.map((t) => t.adelanto.enSoles())).toEqual([
      '30.00',
      '40.00',
    ]);
  });

  it('retiene los turnos hasta el plazo o hasta que empiece el primero', async () => {
    const local = conCuatroTurnos(undefined, enLima('2026-11-28', '18:55'));

    const { venceEn } = await local.reservar.ejecutar(
      unPedido({ turnos: 2, precio: '160.00', adelanto: '80.00' }),
    );

    expect(venceEn).toEqual(enLima('2026-11-28', '19:00'));
  });

  it('si los montos que vio no son los de todos los turnos, no separa y devuelve los totales', async () => {
    const { reservar, reservas } = conCuatroTurnos();

    const rechazo = reservar.ejecutar(unPedido({ turnos: 2 }));

    await expect(rechazo).rejects.toMatchObject({
      datos: { precio: '160.00', adelanto: '80.00' },
    });
    expect(reservas.reservas).toHaveLength(0);
  });

  it('si no caben hasta el cierre, dice cuántos caben', async () => {
    const { reservar } = conCuatroTurnos();

    await expect(
      reservar.ejecutar(
        unPedido({
          desde: '21:00',
          turnos: 3,
          precio: '240.00',
          adelanto: '120.00',
        }),
      ),
    ).rejects.toMatchObject({
      errores: { turnos: 'Desde las 21:00 hay 2 turnos hasta el cierre.' },
    });
  });

  it('si una de las horas ya no está libre, dice cuál y en qué otras canchas está libre todo el rango', async () => {
    const local = conCuatroTurnos();
    local.turnos.turnos[1] = elTurnoDe('20:00', '80.00', false);
    local.canchasDelRango.libres = [{ id: 2, nombre: 'Cancha 2' }];

    const rechazo = local.reservar.ejecutar(
      unPedido({ turnos: 3, precio: '240.00', adelanto: '120.00' }),
    );

    await expect(rechazo).rejects.toThrow(TurnoNoDisponibleError);
    await expect(rechazo).rejects.toMatchObject({
      message:
        'El turno de las 20:00 ya no está libre. Elige otro horario u otra cancha.',
      datos: {
        ocupados: ['20:00'],
        otrasCanchas: [{ id: 2, nombre: 'Cancha 2' }],
      },
    });
    expect(local.canchasDelRango.pedidos).toEqual([
      {
        tipo: 'FUTBOL_5',
        inicio: enLima('2026-11-28', '19:00'),
        fin: enLima('2026-11-28', '22:00'),
      },
    ]);
    expect(local.reservas.reservas).toHaveLength(0);
  });

  it('si otra persona gana una de las horas al guardar, dice cuál se ocupó y ofrece otras canchas', async () => {
    const local = conCuatroTurnos();
    local.canchasDelRango.libres = [{ id: 3, nombre: 'Cancha 3' }];
    local.reservas.alGuardar = () => {
      local.turnos.turnos[2] = elTurnoDe('21:00', '80.00', false);
      throw new TurnoNoDisponibleError();
    };

    await expect(
      local.reservar.ejecutar(
        unPedido({ turnos: 3, precio: '240.00', adelanto: '120.00' }),
      ),
    ).rejects.toMatchObject({
      datos: {
        ocupados: ['21:00'],
        otrasCanchas: [{ id: 3, nombre: 'Cancha 3' }],
      },
    });
  });

  it('desde la web no separa más turnos que el tope que fijó administración', async () => {
    const local = conCuatroTurnos();
    local.topes.turnos = 2;

    await expect(
      local.reservar.ejecutar(
        unPedido({ turnos: 3, precio: '240.00', adelanto: '120.00' }),
      ),
    ).rejects.toMatchObject({
      errores: { turnos: 'Desde la web se separan hasta 2 turnos seguidos.' },
    });
  });

  it('recepción no tiene ese tope', async () => {
    const local = conCuatroTurnos();
    local.topes.turnos = 2;

    const { estado } = await local.reservar.desdeRecepcion(
      {
        ...unPedido({ turnos: 4, precio: '320.00', adelanto: '160.00' }),
        cobro: { monto: '160.00', metodo: 'EFECTIVO' },
      },
      99,
    );

    expect(estado).toBe('CONFIRMADA');
    expect(local.reservas.reservas[0].turnos).toHaveLength(4);
  });

  it('sin pagar, los turnos de todas sus reservas no pasan del tope', async () => {
    const local = conCuatroTurnos();
    local.topes.turnos = 3;
    await local.reservar.ejecutar(
      unPedido({ turnos: 2, precio: '160.00', adelanto: '80.00' }),
    );

    const rechazo = local.reservar.ejecutar(
      unPedido({
        desde: '21:00',
        turnos: 2,
        precio: '160.00',
        adelanto: '80.00',
      }),
    );

    await expect(rechazo).rejects.toThrow(TurnosPendientesError);
    await expect(rechazo).rejects.toMatchObject({
      message:
        'Sin pagar, una cuenta puede retener hasta 3 turnos a la vez y esta ya tiene 2. Paga una reserva o espera a que venza para separar más.',
    });
    expect(local.reservas.reservas).toHaveLength(1);
    expect(local.reservas.reservas[0].titularId).toBe(JUGADOR);
  });

  it('una reserva pagada no cuenta para ese límite', async () => {
    const local = conCuatroTurnos();
    local.topes.turnos = 3;
    await local.reservar.desdeRecepcion(
      {
        ...unPedido({ turnos: 2, precio: '160.00', adelanto: '80.00' }),
        cobro: { monto: '80.00', metodo: 'EFECTIVO' },
      },
      99,
    );

    const { estado } = await local.reservar.ejecutar(
      unPedido({
        desde: '21:00',
        turnos: 2,
        precio: '160.00',
        adelanto: '80.00',
      }),
    );

    expect(estado).toBe('PENDIENTE_DE_PAGO');
  });
});
