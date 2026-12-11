import { prepararElClub as preparar } from '../../../../test/club/fabricas/club-en-memoria';
import { unosDatosDelLocal } from '../../../../test/datos-del-local/fabricas/datos-del-local-validos';
import { PorcentajeDeAdelanto } from '../../adelanto/api-adelanto';
import { MinutosParaPagar } from '../../plazo-de-pago/api-plazo-de-pago';
import { TopeDeTurnos } from '../../tope-de-turnos/api-tope-de-turnos';
import { ReglaDeCancelacion } from '../../cancelacion/api-cancelacion';
import { construirHorario } from '../../horario/api-horario';
import { construirTarifa } from '../../tarifas/api-tarifas';

const GUARDADA = { guardadaEn: new Date(0), guardadaPor: 'Valeria León' };
const GUARDADO = { guardadoEn: new Date(0), guardadoPor: 'Valeria León' };

function unaTarifa(
  cambios: Partial<{
    precioDia: string;
    precioNoche: string;
    duracionDelTurno: string;
  }> = {},
) {
  return {
    ...GUARDADA,
    id: 1,
    tarifa: construirTarifa('FUTBOL_7', {
      precioDia: '120',
      precioNoche: '150',
      duracionDelTurno: '1',
      ofreceTurnoCorto: false,
      ...cambios,
    }),
  };
}

/** Abre el lunes y el sábado hasta las 23:00, con la noche desde las 18:00. */
function unHorario(apertura: { lunes: string; sabado: string }) {
  return {
    ...GUARDADO,
    id: 1,
    horario: construirHorario({
      inicioDeLaNoche: '18:00',
      dias: [
        { dia: 'LUNES', abierto: true, abre: apertura.lunes, cierra: '23:00' },
        {
          dia: 'SABADO',
          abierto: true,
          abre: apertura.sabado,
          cierra: '23:00',
        },
        ...['MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'DOMINGO'].map(
          (dia) => ({ dia, abierto: false }),
        ),
      ],
    }),
  };
}

describe('Consultar lo que se muestra del club', () => {
  it('sin nada guardado no inventa precios, horario, adelanto ni regla; el plazo, la llegada y el tope son los que rigen por defecto', async () => {
    const { consultar } = preparar();

    await expect(consultar.ejecutar()).resolves.toEqual({
      canchas: [],
      tarifas: [],
      horario: null,
      adelanto: null,
      cancelacion: null,
      adicionales: [],
      local: null,
      minutosParaPagar: 15,
      llegada: { minutosAntes: 30, minutosDespues: 15 },
      turnosPorReserva: 4,
      pagoConQr: true,
    });
  });

  it('informa si el pago con QR está desactivado en este entorno', async () => {
    const { consultar } = preparar({ pagoConQr: false });

    expect((await consultar.ejecutar()).pagoConQr).toBe(false);
  });

  it('da el tope de turnos seguidos que guardó administración', async () => {
    const { consultar, topes } = preparar();
    await topes.guardarSegun(() => TopeDeTurnos.restaurar(6), {
      id: 1,
      en: new Date(0),
    });

    expect((await consultar.ejecutar()).turnosPorReserva).toBe(6);
  });

  it('da el plazo para pagar y la ventana de llegada que guardó administración', async () => {
    const { consultar, plazos, ventanas } = preparar();
    plazos.versiones.push({
      ...GUARDADO,
      id: 1,
      minutos: MinutosParaPagar.restaurar(20),
    });
    ventanas.versiones.push({
      minutosAntes: 20,
      minutosDespues: 10,
      version: 1,
      guardadaEn: new Date(0),
      guardadaPor: 'Valeria León',
    });

    const club = await consultar.ejecutar();

    expect(club.minutosParaPagar).toBe(20);
    expect(club.llegada).toEqual({ minutosAntes: 20, minutosDespues: 10 });
  });

  it('muestra las canchas operativas y los adicionales activos tal como los da el catálogo', async () => {
    const { consultar, catalogo } = preparar();
    catalogo.canchas.push({
      id: 1,
      nombre: 'Cancha 1',
      tipo: 'FUTBOL_5',
      tieneIluminacion: true,
      caracteristicas: ['BANCAS'],
      nota: null,
    });
    catalogo.adicionales.push({
      nombre: 'Balón',
      descripcion: null,
      precio: '45.00',
    });

    const club = await consultar.ejecutar();

    expect(club.canchas[0].nombre).toBe('Cancha 1');
    expect(club.adicionales).toEqual([
      { nombre: 'Balón', descripcion: null, precio: '45.00' },
    ]);
  });

  it('da la tarifa vigente de cada tipo que la tiene', async () => {
    const { consultar, tarifas } = preparar();
    tarifas.versiones.push({
      ...GUARDADA,
      id: 1,
      tarifa: construirTarifa('FUTBOL_7', {
        precioDia: '120',
        precioNoche: '150',
        duracionDelTurno: '2',
        ofreceTurnoCorto: false,
      }),
    });

    const { tarifas: vigentes } = await consultar.ejecutar();

    expect(vigentes).toEqual([
      {
        tipo: 'FUTBOL_7',
        precioDia: '120.00',
        precioNoche: '150.00',
        duracionDelTurnoHoras: 2,
        adelantoDia: null,
        adelantoNoche: null,
        cruzaLaNoche: false,
      },
    ]);
  });

  it('da el adelanto de un turno de día y de uno de noche, a 10 céntimos hacia abajo', async () => {
    const { consultar, tarifas, adelantos } = preparar();
    tarifas.versiones.push(
      unaTarifa({ precioDia: '80', precioNoche: '95.50' }),
    );
    adelantos.versiones.push({
      ...GUARDADO,
      id: 1,
      porcentaje: PorcentajeDeAdelanto.crear('33'),
    });

    const [tarifa] = (await consultar.ejecutar()).tarifas;

    expect(tarifa.adelantoDia).toBe('26.40');
    expect(tarifa.adelantoNoche).toBe('31.50');
  });

  it('dice que la tarifa cruza la noche si algún turno del horario empieza de día y termina de noche', async () => {
    const { consultar, tarifas, horarios } = preparar();
    tarifas.versiones.push(unaTarifa({ duracionDelTurno: '2' }));
    horarios.versiones.push(unHorario({ lunes: '08:00', sabado: '07:00' }));

    const [tarifa] = (await consultar.ejecutar()).tarifas;

    expect(tarifa.cruzaLaNoche).toBe(true);
  });

  it('dice que la tarifa no cruza la noche si cada turno queda de día o de noche', async () => {
    const { consultar, tarifas, horarios } = preparar();
    tarifas.versiones.push(unaTarifa({ duracionDelTurno: '2' }));
    horarios.versiones.push(unHorario({ lunes: '08:00', sabado: '08:00' }));

    const [tarifa] = (await consultar.ejecutar()).tarifas;

    expect(tarifa.cruzaLaNoche).toBe(false);
  });

  it('da el horario de los días que abre, con su hora de noche', async () => {
    const { consultar, horarios } = preparar();
    horarios.versiones.push({
      ...GUARDADO,
      id: 1,
      horario: construirHorario({
        inicioDeLaNoche: '18:00',
        dias: [
          { dia: 'LUNES', abierto: true, abre: '08:00', cierra: '23:00' },
          {
            dia: 'SABADO',
            abierto: true,
            abre: '07:00',
            cierra: '24:00',
            inicioDeLaNoche: '17:30',
          },
          ...['MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'DOMINGO'].map(
            (dia) => ({ dia, abierto: false }),
          ),
        ],
      }),
    });

    const { horario } = await consultar.ejecutar();

    expect(horario).toEqual({
      dias: [
        {
          dia: 'LUNES',
          abre: '08:00',
          cierra: '23:00',
          inicioDeLaNoche: '18:00',
        },
        {
          dia: 'SABADO',
          abre: '07:00',
          cierra: '24:00',
          inicioDeLaNoche: '17:30',
        },
      ],
    });
  });

  it('da el adelanto y la regla de cancelación vigentes', async () => {
    const { consultar, adelantos, reglas } = preparar();
    adelantos.versiones.push({
      ...GUARDADO,
      id: 1,
      porcentaje: PorcentajeDeAdelanto.crear('50'),
    });
    reglas.versiones.push({
      ...GUARDADA,
      id: 1,
      regla: ReglaDeCancelacion.crear([
        { desdeHoras: '24', porcentaje: '100', ofreceCredito: true },
        { desdeHoras: '0', porcentaje: '0', ofreceCredito: false },
      ]),
    });

    const club = await consultar.ejecutar();

    expect(club.adelanto).toBe(50);
    expect(club.cancelacion).toEqual([
      { desdeHoras: 24, porcentaje: 100, ofreceCredito: true },
      { desdeHoras: 0, porcentaje: 0, ofreceCredito: false },
    ]);
  });

  it('muestra los datos del local vigentes, con la dirección completa y sin su versión', async () => {
    const { consultar, definirLocal } = preparar();
    await definirLocal.ejecutar(
      { ...unosDatosDelLocal({ fijo: '044123456' }), versionLeida: null },
      9,
    );

    expect((await consultar.ejecutar()).local).toEqual({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion:
        'Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad',
      celular: '987654321',
      fijo: '044123456',
      correo: 'contacto@laprevia.pe',
      horarioDeOficina: {
        dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
        abre: '08:00',
        cierra: '16:00',
      },
    });
  });
});
