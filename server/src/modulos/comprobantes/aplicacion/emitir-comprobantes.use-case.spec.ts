import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  ComprobantesEnMemoria,
  EMISOR_DE_PRUEBA,
  SunatDePrueba,
  unCobro,
} from '../../../../test/comprobantes/dobles/comprobantes-en-memoria';
import { EmitirComprobantesUseCase } from './emitir-comprobantes.use-case';

const AHORA = new Date('2026-12-04T20:30:15Z');

function preparar(comprobantes = new ComprobantesEnMemoria([unCobro()])) {
  const sunat = new SunatDePrueba();
  const caso = new EmitirComprobantesUseCase({
    comprobantes,
    sunat,
    emisor: EMISOR_DE_PRUEBA,
    reloj: new RelojDePrueba(AHORA),
    pausa: () => Promise.resolve(),
  });
  return { caso, sunat, comprobantes };
}

describe('EmitirComprobantesUseCase', () => {
  it('emite la boleta del cobro con el IGV separado, la firma con su número y la envía a SUNAT', async () => {
    const { caso, sunat, comprobantes } = preparar();

    await caso.ejecutar();

    expect(sunat.firmados[0]).toMatchObject({
      tipo: 'BOLETA',
      serie: 'B001',
      numero: 1,
      fechaDeEmision: '2026-12-04',
      horaDeEmision: '15:30:15',
      emisor: { ruc: '10609940463' },
      adquirente: {
        tipoDeDocumento: '1',
        numero: '60994046',
        nombre: 'ANA RÍOS TORRES',
      },
      descripcion:
        'Alquiler de Cancha 1 el 05/12/2026 de 19:00 a 20:00 (adelanto)',
      nota: null,
    });
    expect(sunat.firmados[0].desglose.igv.enSoles()).toBe('4.58');
    expect(comprobantes.guardados[0]).toMatchObject({
      intentoDePagoId: 7,
      datosDelLocalId: 3,
      valorResumen: 'resumen',
    });
    expect(sunat.enviados).toEqual(['10609940463-03-B001-1']);
    expect(comprobantes.guardados[0].respuesta).toEqual({
      estado: 'ACEPTADO',
      codigo: '0',
      mensaje: 'Aceptada',
      cdr: '<cdr/>',
    });
  });

  it('con factura pedida emite una factura a la empresa en la serie F001', async () => {
    const factura = {
      ruc: '20100066603',
      razonSocial: 'Deportes del Norte S.A.C.',
      direccion: null,
    };
    const { caso, sunat } = preparar(
      new ComprobantesEnMemoria([unCobro({ factura })]),
    );

    await caso.ejecutar();

    expect(sunat.firmados[0]).toMatchObject({
      tipo: 'FACTURA',
      serie: 'F001',
      adquirente: { tipoDeDocumento: '6', numero: '20100066603' },
    });
  });

  it('una devolución lleva su nota de crédito, que modifica el comprobante del cobro con su motivo', async () => {
    const modifica = {
      id: 1,
      tipo: 'BOLETA' as const,
      serie: 'B001',
      numero: 1,
      total: Monto.crear('30'),
      adquirente: {
        tipoDeDocumento: '1' as const,
        numero: '60994046',
        nombre: 'ANA RÍOS TORRES',
        direccion: null,
      },
      descripcion:
        'Alquiler de Cancha 1 el 05/12/2026 de 19:00 a 20:00 (adelanto)',
    };
    const { caso, sunat, comprobantes } = preparar(
      new ComprobantesEnMemoria(
        [],
        [{ devolucionId: 4, reservaId: 1, monto: Monto.crear('15'), modifica }],
      ),
    );

    await caso.ejecutar();

    expect(sunat.firmados[0]).toMatchObject({
      tipo: 'NOTA_DE_CREDITO',
      serie: 'BC01',
      adquirente: { numero: '60994046' },
      nota: {
        modifica: { tipo: 'BOLETA', serie: 'B001', numero: 1 },
        motivo: '09',
        sustento: 'Devolución de lo pagado en línea',
      },
    });
    expect(comprobantes.guardados[0]).toMatchObject({
      devolucionEnLineaId: 4,
      referenciaId: 1,
      motivoDeLaNota: '09',
    });
  });

  it('un rechazo de SUNAT queda anotado y no se vuelve a enviar; una excepción, sí', async () => {
    const { caso, sunat, comprobantes } = preparar();
    sunat.respuesta = {
      tipo: 'EXCEPCION',
      codigo: null,
      descripcion: 'SUNAT no respondió.',
    };

    await caso.ejecutar();
    expect(comprobantes.guardados[0].respuesta).toMatchObject({
      estado: 'POR_ENVIAR',
      mensaje: 'SUNAT no respondió.',
    });
    sunat.respuesta = {
      tipo: 'RECHAZADO',
      codigo: '2047',
      descripcion: 'Falta el emisor',
      cdr: '<cdr/>',
    };
    await caso.ejecutar();
    await caso.ejecutar();

    expect(sunat.enviados).toHaveLength(2);
    expect(comprobantes.guardados[0].respuesta).toMatchObject({
      estado: 'RECHAZADO',
      codigo: '2047',
    });
  });

  it('sin los datos del local no emite nada', async () => {
    const sunat = new SunatDePrueba();
    const comprobantes = new ComprobantesEnMemoria([unCobro()]);
    const caso = new EmitirComprobantesUseCase({
      comprobantes,
      sunat,
      emisor: {
        vigente: () => Promise.resolve(null),
        deLaVersion: () => Promise.resolve(null),
      },
      reloj: new RelojDePrueba(AHORA),
      pausa: () => Promise.resolve(),
    });

    expect(await caso.ejecutar()).toBe(0);
    expect(comprobantes.guardados).toEqual([]);
  });

  it('emitirDePago firma al instante un pago presencial sin bloquear en el envío a SUNAT', async () => {
    const presencial = unCobro({
      intentoId: null,
      pagoId: 55,
      conceptos: ['SALDO'],
      descripcionPropia: 'Reposición de material deportivo: Balón (1) (reserva LP-123)',
    });
    const { caso, sunat, comprobantes } = preparar(
      new ComprobantesEnMemoria([presencial]),
    );

    expect(await caso.emitirDePago(55)).toBe(true);
    expect(comprobantes.guardados[0]).toMatchObject({
      pagoId: 55,
      intentoDePagoId: null,
      descripcion: 'Reposición de material deportivo: Balón (1) (reserva LP-123)',
    });
    expect(sunat.enviados).toEqual([]);
  });

  it('emite nota de crédito de una devolución entregada en recepción', async () => {
    const modifica = {
      id: 2,
      tipo: 'BOLETA' as const,
      serie: 'B001',
      numero: 4,
      total: Monto.crear('40'),
      adquirente: null,
      descripcion: 'Alquiler de Cancha 1 el 05/12/2026 de 19:00 a 20:00 (adelanto)',
    };
    const { caso, sunat, comprobantes } = preparar(
      new ComprobantesEnMemoria(
        [],
        [
          {
            devolucionId: null,
            devolucionEntregadaId: 9,
            sustento: 'Devolución en recepción',
            reservaId: 1,
            monto: Monto.crear('40'),
            modifica,
          },
        ],
      ),
    );

    await caso.ejecutar();

    expect(sunat.firmados[0].nota).toMatchObject({
      motivo: '01',
      sustento: 'Devolución en recepción',
    });
    expect(comprobantes.guardados[0]).toMatchObject({
      devolucionEnLineaId: null,
      devolucionEntregadaId: 9,
      referenciaId: 2,
    });
  });
});
