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

  it('el check-in dice con qué cancha empezó la reserva', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'CHECK_IN',
      sujeto: 'Reserva 7K3Q9X',
      detalle: { cancha: 'Cancha 2', monto: '40.00', metodo: 'efectivo' },
    });

    expect(descrito.detalle).toEqual([
      { campo: 'Estado', antes: 'Confirmada', despues: 'En juego' },
      { campo: 'Cancha', antes: null, despues: 'Cancha 2' },
      { campo: 'Saldo cobrado', antes: null, despues: 'S/ 40.00' },
      { campo: 'Método de pago', antes: null, despues: 'Efectivo' },
    ]);
  });

  it('la reubicación dice de qué cancha a cuál pasó, el turno y el motivo', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'REUBICACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        canchaAnterior: 'Cancha 2',
        canchaNueva: 'Cancha 3',
        inicio: '2026-11-28T19:00:00-05:00',
        fin: '2026-11-28T20:00:00-05:00',
        motivo: 'Se rompió el arco de la Cancha 2.',
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Cancha', antes: 'Cancha 2', despues: 'Cancha 3' },
        {
          campo: 'Turno',
          antes: null,
          despues: 'sáb 28 nov 2026, 19:00 – 20:00',
        },
        {
          campo: 'Motivo',
          antes: null,
          despues: 'Se rompió el arco de la Cancha 2.',
        },
      ],
    });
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

  it('la finalización con salida anticipada detalla las horas liberadas y que no hubo devolución', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'FINALIZACION',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        turnosLiberados: [
          {
            inicio: '2026-11-28T19:00:00-05:00',
            fin: '2026-11-28T20:00:00-05:00',
          },
          {
            inicio: '2026-11-28T20:00:00-05:00',
            fin: '2026-11-28T21:00:00-05:00',
          },
        ],
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        {
          campo: 'Horas liberadas',
          antes: null,
          despues: '19:00 – 20:00 · 20:00 – 21:00',
        },
        {
          campo: 'Devolución',
          antes: null,
          despues: 'Ninguna (se fueron antes)',
        },
      ],
    });
  });
});
