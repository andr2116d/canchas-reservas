import { describirRegistro } from './describir-registro';

describe('describirRegistro de las reglas del local', () => {
  it('una tarifa nueva muestra todos sus valores; el tipo es el sujeto', () => {
    const descrito = describirRegistro({
      categoria: 'TARIFAS',
      accion: 'ALTA',
      sujeto: 'FUTBOL_7',
      detalle: {
        antes: null,
        despues: {
          precioDia: '50.00',
          precioNoche: '80.00',
          duracion: 2,
          turnoCorto: false,
        },
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Fútbol 7',
      detalle: [
        { campo: 'Precio de día', antes: null, despues: 'S/ 50.00' },
        { campo: 'Precio de noche', antes: null, despues: 'S/ 80.00' },
        { campo: 'Duración del turno', antes: null, despues: '2 h' },
        { campo: 'Turno corto', antes: null, despues: 'No se ofrece' },
      ],
    });
  });

  it('una tarifa editada muestra solo lo que cambió', () => {
    const { detalle } = describirRegistro({
      categoria: 'TARIFAS',
      accion: 'EDICION',
      sujeto: 'FUTBOL_5',
      detalle: {
        antes: {
          precioDia: '50.00',
          precioNoche: '80.00',
          duracion: 1,
          turnoCorto: false,
        },
        despues: {
          precioDia: '55.00',
          precioNoche: '80.00',
          duracion: 1,
          turnoCorto: true,
        },
      },
    });

    expect(detalle).toEqual([
      { campo: 'Precio de día', antes: 'S/ 50.00', despues: 'S/ 55.00' },
      { campo: 'Turno corto', antes: 'No se ofrece', despues: 'Se ofrece' },
    ]);
  });

  it('el horario dice qué reservas por jugar quedaron fuera y se respetan', () => {
    const version = {
      noche: 1080,
      dias: [{ dia: 'LUNES', apertura: 480, cierre: 1380, noche: null }],
    };
    const descrito = describirRegistro({
      categoria: 'HORARIO',
      accion: 'EDICION',
      sujeto: null,
      detalle: {
        antes: version,
        despues: {
          ...version,
          dias: [{ dia: 'LUNES', apertura: 480, cierre: 1110, noche: null }],
        },
        reservasFueraDeHorario: ['7K3Q9X', 'ABCDEF'],
      },
    });

    expect(descrito.detalle).toEqual([
      { campo: 'Lunes', antes: '08:00 – 23:00', despues: '08:00 – 18:30' },
      {
        campo: 'Reservas que quedaron fuera y se respetan',
        antes: null,
        despues: '7K3Q9X, ABCDEF',
      },
    ]);
  });

  it('el horario muestra los días y la noche que cambiaron', () => {
    const descrito = describirRegistro({
      categoria: 'HORARIO',
      accion: 'EDICION',
      sujeto: null,
      detalle: {
        antes: {
          noche: 1080,
          dias: [
            { dia: 'LUNES', apertura: 480, cierre: 1380, noche: null },
            { dia: 'MARTES', apertura: 480, cierre: 1380, noche: null },
          ],
        },
        despues: {
          noche: 1140,
          dias: [
            { dia: 'LUNES', apertura: 540, cierre: 1440, noche: null },
            { dia: 'DOMINGO', apertura: 480, cierre: 1200, noche: 1020 },
          ],
        },
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Horario de atención',
      detalle: [
        { campo: 'Inicio de la noche', antes: '18:00', despues: '19:00' },
        { campo: 'Lunes', antes: '08:00 – 23:00', despues: '09:00 – 24:00' },
        { campo: 'Martes', antes: '08:00 – 23:00', despues: 'Cerrado' },
        {
          campo: 'Domingo',
          antes: 'Cerrado',
          despues: '08:00 – 20:00, noche desde 17:00',
        },
      ],
    });
  });

  it('la regla de cancelación muestra sus rangos antes y después', () => {
    const descrito = describirRegistro({
      categoria: 'CANCELACION',
      accion: 'EDICION',
      sujeto: null,
      detalle: {
        antes: [
          { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
          { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
        ],
        despues: [
          { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
          { desdeHoras: 48, porcentaje: 100, ofreceCredito: false },
        ],
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Regla de cancelación',
      detalle: [
        {
          campo: 'Rangos',
          antes: 'Desde 24 h: 100 % o crédito · desde 0 h: 0 %',
          despues: 'Desde 48 h: 100 % · desde 0 h: 0 %',
        },
      ],
    });
  });

  it('el adelanto mínimo muestra el porcentaje antes y después', () => {
    const descrito = describirRegistro({
      categoria: 'ADELANTO',
      accion: 'EDICION',
      sujeto: null,
      detalle: { antes: { porcentaje: 40 }, despues: { porcentaje: 50 } },
    });

    expect(descrito).toEqual({
      sujeto: 'Adelanto mínimo',
      detalle: [
        { campo: 'Porcentaje del turno', antes: '40 %', despues: '50 %' },
      ],
    });
  });

  it('la ventana de check-in muestra solo los minutos que cambiaron', () => {
    const descrito = describirRegistro({
      categoria: 'VENTANA_DE_LLEGADA',
      accion: 'EDICION',
      sujeto: null,
      detalle: {
        antes: { minutosAntes: 30, minutosDespues: 15 },
        despues: { minutosAntes: 30, minutosDespues: 0 },
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Ventana de check-in',
      detalle: [
        { campo: 'Después del inicio', antes: '15 min', despues: '0 min' },
      ],
    });
  });
});

describe('describirRegistro del tope de turnos', () => {
  it('se nombra como el tope y compara los turnos de antes y después', () => {
    expect(
      describirRegistro({
        categoria: 'TOPE_DE_TURNOS',
        accion: 'EDICION',
        sujeto: null,
        detalle: { antes: { turnos: 4 }, despues: { turnos: 1 } },
      }),
    ).toEqual({
      sujeto: 'Turnos seguidos por reserva',
      detalle: [
        { campo: 'Turnos seguidos', antes: '4 turnos', despues: '1 turno' },
      ],
    });
  });
});
