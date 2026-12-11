import { describirRegistro } from './describir-registro';

describe('Detalle de finalización anticipada y recorte de turnos', () => {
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

  it('el recorte de turnos detalla el horario y precio nuevos, lo retenido y la devolución', () => {
    const descrito = describirRegistro({
      categoria: 'RESERVAS',
      accion: 'RECORTE_DE_TURNOS',
      sujeto: 'Reserva 7K3Q9X',
      detalle: {
        cancha: 'Cancha 1',
        inicio: '2026-11-28T18:00:00-05:00',
        finAnterior: '2026-11-28T22:00:00-05:00',
        finNuevo: '2026-11-28T20:00:00-05:00',
        precioAnterior: '320.00',
        precioNuevo: '160.00',
        retenido: '80.00',
        devueltoEnDinero: '80.00',
        devueltoPorLaPasarela: '0.00',
        acreditado: '0.00',
      },
    });

    expect(descrito).toEqual({
      sujeto: 'Reserva 7K3Q9X',
      detalle: [
        { campo: 'Cancha', antes: null, despues: 'Cancha 1' },
        {
          campo: 'Horario',
          antes: 'sáb 28 nov 2026, 18:00 – 22:00',
          despues: 'sáb 28 nov 2026, 18:00 – 20:00',
        },
        { campo: 'Precio', antes: 'S/ 320.00', despues: 'S/ 160.00' },
        { campo: 'Retenido', antes: null, despues: 'S/ 80.00' },
        { campo: 'Devuelto en dinero', antes: null, despues: 'S/ 80.00' },
      ],
    });
  });
});
