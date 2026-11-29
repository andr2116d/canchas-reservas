import { describirRegistro } from './describir-registro';

describe('Detalle de una reserva en el historial', () => {
  it('la reserva es el sujeto y el detalle dice cancha, turno, montos y canal', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'SEPARACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        cancha: 'Cancha 2',
        inicio: '2026-11-28T19:00:00-05:00',
        fin: '2026-11-28T20:00:00-05:00',
        precio: '80.00',
        adelanto: '40.00',
        canal: 'web',
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Cancha', antes: null, despues: 'Cancha 2' },
        {
          campo: 'Turno',
          antes: null,
          despues: 'sáb 28 nov 2026, 19:00 – 20:00',
        },
        { campo: 'Precio', antes: null, despues: 'S/ 80.00' },
        { campo: 'Adelanto', antes: null, despues: 'S/ 40.00' },
        { campo: 'Canal', antes: null, despues: 'Web' },
      ],
    });
  });
});

describe('Detalle de una reserva que venció', () => {
  it('dice la reserva, su cancha y su turno, sin montos', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'EXPIRACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        cancha: 'Cancha 2',
        inicio: '2026-11-28T19:00:00-05:00',
        fin: '2026-11-28T20:00:00-05:00',
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Cancha', antes: null, despues: 'Cancha 2' },
        {
          campo: 'Turno',
          antes: null,
          despues: 'sáb 28 nov 2026, 19:00 – 20:00',
        },
      ],
    });
  });
});

describe('Detalle del plazo para pagar', () => {
  it('se nombra como el plazo y compara los minutos de antes y después', () => {
    const descrito = describirRegistro({
      categoria: 'PLAZO_DE_PAGO',
      accion: 'EDICION',
      sujeto: null,
      detalle: { antes: { minutos: 15 }, despues: { minutos: 30 } },
    });

    expect(descrito).toEqual({
      sujeto: 'Plazo para pagar el adelanto',
      detalle: [
        { campo: 'Minutos para pagar', antes: '15 min', despues: '30 min' },
      ],
    });
  });
});

describe('Detalle de entrega, corrección y retiro de material', () => {
  it('muestra el material y las cantidades en entrega, corrección y retiro', () => {
    expect(
      describirRegistro({
        categoria: 'RESERVAS',
        accion: 'ENTREGA_DE_MATERIAL',
        sujeto: 'Reserva 7K3Q9X',
        detalle: {
          adicional: 'Chalecos',
          cantidadAnterior: null,
          cantidadNueva: 4,
        },
      }),
    ).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Material', antes: null, despues: 'Chalecos' },
        { campo: 'Cantidad', antes: null, despues: '4' },
      ],
    });

    expect(
      describirRegistro({
        categoria: 'RESERVAS',
        accion: 'CORRECCION_DE_MATERIAL',
        sujeto: 'Reserva 7K3Q9X',
        detalle: {
          adicional: 'Chalecos',
          cantidadAnterior: 4,
          cantidadNueva: 6,
        },
      }),
    ).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Material', antes: null, despues: 'Chalecos' },
        { campo: 'Cantidad', antes: '4', despues: '6' },
      ],
    });

    expect(
      describirRegistro({
        categoria: 'RESERVAS',
        accion: 'RETIRO_DE_MATERIAL',
        sujeto: 'Reserva 7K3Q9X',
        detalle: {
          adicional: 'Chalecos',
          cantidadAnterior: 6,
          cantidadNueva: null,
        },
      }),
    ).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Material', antes: null, despues: 'Chalecos' },
        { campo: 'Cantidad', antes: '6', despues: 'Retirado' },
      ],
    });
  });
});

describe('Detalle de una ausencia y de su corrección', () => {
  it('la ausencia dice el cambio de estado, la cancha y el turno', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'AUSENCIA',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        cancha: 'Cancha 2',
        inicio: '2026-11-28T19:00:00-05:00',
        fin: '2026-11-28T20:00:00-05:00',
      },
    });

    expect(descrito.detalle).toEqual([
      { campo: 'Estado', antes: 'Confirmada', despues: 'Ausente' },
      { campo: 'Cancha', antes: null, despues: 'Cancha 2' },
      {
        campo: 'Turno',
        antes: null,
        despues: 'sáb 28 nov 2026, 19:00 – 20:00',
      },
    ]);
  });

  it('la corrección dice que vuelve a confirmada y por qué', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'CORRECCION_DE_AUSENCIA',
      sujeto: 'Reserva 7K3Q9X',
      detalle: { motivo: 'El cliente llegó y esperaba en la puerta.' },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Estado', antes: 'Ausente', despues: 'Confirmada' },
        {
          campo: 'Motivo',
          antes: null,
          despues: 'El cliente llegó y esperaba en la puerta.',
        },
      ],
    });
  });
});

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
