import { redactar } from './redaccion';
import type { Hecho } from './hecho';

const RESERVA = {
  codigo: '7K3Q9X',
  cancha: 'Cancha 1',
  inicio: new Date('2026-12-06T00:00:00Z'),
  venceEn: new Date('2026-12-05T23:45:00Z'),
};
const unHecho = (cambios: Partial<Hecho> = {}): Hecho => ({
  clave: 'separada:1',
  tipo: 'TURNO_SEPARADO',
  titularId: 7,
  nombre: 'Ana',
  reserva: RESERVA,
  detalle: null,
  ...cambios,
});
const URL = 'https://laprevia.andr2116d.online';

/** La redacción de un hecho de reserva, que siempre lleva correo. */
function conCorreo(hecho: Hecho) {
  const { correo, whatsapp } = redactar(hecho, URL);
  if (!correo) throw new Error('El hecho de una reserva debía llevar correo.');
  return { correo, whatsapp };
}

describe('Redacción de los mensajes al jugador', () => {
  it('el turno separado dice hasta cuándo pagar, por correo y por WhatsApp, con el enlace a la reserva', () => {
    const { correo, whatsapp } = conCorreo(unHecho());

    expect(correo.asunto).toBe(
      'Separaste la Cancha 1 · paga antes de las 18:45',
    );
    expect(correo.parrafos).toContain(
      'Separaste la Cancha 1 el sábado 5 de diciembre a las 19:00.',
    );
    expect(correo.enlace).toEqual({
      texto: 'Pagar mi reserva',
      url: `${URL}/inicio/mis-reservas/7K3Q9X`,
    });
    expect(whatsapp).toEqual({
      plantilla: 'TURNO_SEPARADO',
      parametros: [
        'Ana',
        'la Cancha 1',
        'sábado 5 de diciembre a las 19:00',
        '18:45',
      ],
      ruta: 'inicio/mis-reservas/7K3Q9X',
    });
  });

  it('la confirmación dice que el comprobante está en la reserva', () => {
    const { correo, whatsapp } = conCorreo(
      unHecho({ tipo: 'RESERVA_CONFIRMADA' }),
    );

    expect(correo.asunto).toBe('Tu reserva 7K3Q9X está confirmada');
    expect(whatsapp.parametros).toEqual([
      'Ana',
      '7K3Q9X',
      'la Cancha 1',
      'sábado 5 de diciembre a las 19:00',
    ]);
  });

  it('los recordatorios y el check-in dicen cuándo y dónde', () => {
    const fecha = [
      'Ana',
      '7K3Q9X',
      'la Cancha 1',
      'sábado 5 de diciembre a las 19:00',
    ];
    for (const tipo of ['RECORDATORIO_DIA', 'RECORDATORIO_HORAS'] as const)
      expect(redactar(unHecho({ tipo }), URL).whatsapp).toMatchObject({
        plantilla: 'RECORDATORIO',
        parametros: fecha,
      });
    expect(
      redactar(unHecho({ tipo: 'RECORDATORIO_DIA' }), URL).correo?.asunto,
    ).toBe('Te esperamos mañana: Cancha 1, 19:00');
    expect(redactar(unHecho({ tipo: 'CHECK_IN' }), URL)).toMatchObject({
      correo: { asunto: 'Ya puedes hacer check-in: Cancha 1, 19:00' },
      whatsapp: {
        plantilla: 'CHECK_IN',
        parametros: ['Ana', '7K3Q9X', 'la Cancha 1', '19:00'],
      },
    });
  });

  it.each([
    ['RESERVA_VENCIDA', 'venció sin pagarse y el turno quedó libre'],
    ['RESERVA_CANCELADA', 'la cancelamos'],
    ['CANCELACION_PROPIA', 'la cancelaste'],
    ['DEVOLUCION_REGISTRADA', 'registramos tu devolución'],
    ['CREDITO_HABILITADO', 'habilitamos tu crédito para otra reserva'],
    ['RESERVA_REUBICADA', 'cambiamos tu cancha'],
    ['RESERVA_AUSENTE', 'la marcamos como ausente'],
  ] as const)(
    '%s solo avisa la novedad: el detalle se ve en la web',
    (tipo, novedad) => {
      const { correo, whatsapp } = conCorreo(unHecho({ tipo }));

      expect(whatsapp).toMatchObject({
        plantilla: 'NOVEDAD_DE_RESERVA',
        parametros: ['Ana', '7K3Q9X', novedad],
      });
      expect(correo.parrafos.join(' ')).toContain(
        'Revisa el detalle en tu reserva',
      );
    },
  );

  it('una emergencia en la cancha ofrece devolución del 100 %, reprogramación o crédito sin exponer el motivo interno', () => {
    const { correo, whatsapp } = conCorreo(
      unHecho({ tipo: 'RESERVA_AFECTADA_POR_EMERGENCIA' }),
    );

    expect(correo.asunto).toBe('Tu reserva 7K3Q9X fue afectada por una emergencia');
    expect(correo.parrafos.join(' ')).toContain(
      'devolución del 100 %, reprogramación sin costo o crédito',
    );
    expect(correo.enlace).toEqual({
      texto: 'Ver mi reserva',
      url: `${URL}/inicio/mis-reservas/7K3Q9X`,
    });
    expect(whatsapp).toMatchObject({
      plantilla: 'NOVEDAD_DE_RESERVA',
      parametros: [
        'Ana',
        '7K3Q9X',
        'fue afectada por una emergencia en la cancha; puedes elegir devolución del 100 %, reprogramación sin costo o crédito',
      ],
    });
  });

  it('el reclamo respondido lleva su número y no es de una reserva', () => {
    const { whatsapp, correo } = redactar(
      unHecho({
        tipo: 'RECLAMO_RESPONDIDO',
        reserva: null,
        detalle: '000014-2026',
      }),
      URL,
    );

    expect(whatsapp).toEqual({
      plantilla: 'RECLAMO_RESPONDIDO',
      parametros: ['Ana', '000014-2026'],
      ruta: 'inicio/reclamos',
    });
    expect(correo).toBeNull();
  });
});
