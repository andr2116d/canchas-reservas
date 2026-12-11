import { describirRegistro } from './describir-registro';

describe('Detalle de una cancelación del jugador', () => {
  const cancelacion = (cambios: Record<string, unknown> = {}) =>
    describirRegistro({
      categoria: 'RESERVAS',
      accion: 'CANCELACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        cancha: 'Cancha 2',
        inicio: '2026-11-28T19:00:00-05:00',
        fin: '2026-11-28T20:00:00-05:00',
        regla: 4,
        desdeHoras: 24,
        porcentaje: 100,
        pagado: '40.00',
        devueltoEnDinero: '0.00',
        acreditado: '40.00',
        retenido: '0.00',
        ...cambios,
      },
    });

  it('dice la reserva, la regla aplicada, lo pagado, la compensación y los importes', () => {
    expect(cancelacion().detalle).toEqual([
      { campo: 'Estado', antes: null, despues: 'Cancelada' },
      { campo: 'Cancha', antes: null, despues: 'Cancha 2' },
      {
        campo: 'Turno',
        antes: null,
        despues: 'sáb 28 nov 2026, 19:00 – 20:00',
      },
      {
        campo: 'Regla aplicada',
        antes: null,
        despues: 'Versión 4 · desde 24 h, 100 %',
      },
      { campo: 'Pagado', antes: null, despues: 'S/ 40.00' },
      { campo: 'Compensación', antes: null, despues: 'Crédito' },
      { campo: 'Devuelto en dinero', antes: null, despues: 'S/ 0.00' },
      { campo: 'Acreditado', antes: null, despues: 'S/ 40.00' },
      { campo: 'Retenido', antes: null, despues: 'S/ 0.00' },
    ]);
  });

  it('con varias horas dice el rango que siguió cada una', () => {
    const deDosHoras = cancelacion({
      fin: '2026-11-28T21:00:00-05:00',
      desdeHoras: 0,
      porcentaje: 0,
      porTurno: [
        { inicio: '2026-11-28T19:00:00-05:00', desdeHoras: 0, porcentaje: 0 },
        {
          inicio: '2026-11-28T20:00:00-05:00',
          desdeHoras: 24,
          porcentaje: 100,
        },
      ],
    });

    expect(deDosHoras.detalle).toContainEqual({
      campo: 'Regla aplicada',
      antes: null,
      despues:
        'Versión 4 · hora por hora: 19:00 desde 0 h, 0 % · 20:00 desde 24 h, 100 %',
    });
  });

  it('con una sola hora en el detalle por hora dice el rango como siempre', () => {
    const deUnaHora = cancelacion({
      porTurno: [
        {
          inicio: '2026-11-28T19:00:00-05:00',
          desdeHoras: 24,
          porcentaje: 100,
        },
      ],
    });

    expect(deUnaHora.detalle).toContainEqual({
      campo: 'Regla aplicada',
      antes: null,
      despues: 'Versión 4 · desde 24 h, 100 %',
    });
  });

  it('nombra la compensación en dinero, o ninguna si no se devolvió nada', () => {
    const enDinero = cancelacion({
      devueltoEnDinero: '40.00',
      acreditado: '0.00',
    });
    const sinNada = cancelacion({
      pagado: '0.00',
      devueltoEnDinero: '0.00',
      acreditado: '0.00',
    });

    expect(enDinero.detalle).toContainEqual({
      campo: 'Compensación',
      antes: null,
      despues: 'Devolución en dinero',
    });
    expect(sinNada.detalle).toContainEqual({
      campo: 'Compensación',
      antes: null,
      despues: 'Ninguna',
    });
  });
});

describe('Detalle de una cancelación por falla del local, una devolución y un crédito', () => {
  const describir = (accion: string, detalle: Record<string, unknown>) =>
    describirRegistro({
      categoria: 'RESERVAS',
      accion: accion as 'CANCELACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle,
    }).detalle;

  it('la cancelación dice su motivo y, si es una falla del local, qué falló', () => {
    const lineas = describir('CANCELACION', {
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: 'Se cortó la luz en toda la cuadra.',
      pagado: '40.00',
      devueltoEnDinero: '40.00',
      acreditado: '0.00',
      retenido: '0.00',
    });

    expect(lineas).toContainEqual({
      campo: 'Motivo',
      antes: null,
      despues: 'Falla del local',
    });
    expect(lineas).toContainEqual({
      campo: 'Qué falló',
      antes: null,
      despues: 'Se cortó la luz en toda la cuadra.',
    });
  });

  it('a pedido del cliente no tiene descripción', () => {
    const lineas = describir('CANCELACION', {
      motivo: 'A_PEDIDO_DEL_CLIENTE',
      descripcion: null,
    });

    expect(lineas).toContainEqual({
      campo: 'Motivo',
      antes: null,
      despues: 'A pedido del cliente',
    });
    expect(lineas.map((linea) => linea.campo)).not.toContain('Qué falló');
  });

  it('la devolución entregada dice el importe y el método', () => {
    expect(
      describir('DEVOLUCION_ENTREGADA', { monto: '15.00', metodo: 'yape' }),
    ).toEqual([
      { campo: 'Devuelto', antes: null, despues: 'S/ 15.00' },
      { campo: 'Método', antes: null, despues: 'Yape' },
    ]);
  });

  it('el crédito habilitado dice su importe', () => {
    expect(describir('CREDITO_HABILITADO', { monto: '40.00' })).toEqual([
      { campo: 'Crédito habilitado', antes: null, despues: 'S/ 40.00' },
    ]);
  });
});
