import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  adquirenteDelCobro,
  contenidoDelQr,
  descripcionDelMaterial,
  descripcionDelTurno,
  motivoDeLaNota,
  nombreDelArchivo,
  serieDe,
} from './comprobante';

const TITULAR = {
  tipoDeDocumento: 'DNI' as const,
  numero: '60994046',
  nombres: 'Ana',
  apellidos: 'Ríos Torres',
};

describe('Comprobante', () => {
  it('cada tipo tiene su serie: B001 boletas, F001 facturas, BC01 y FC01 sus notas de crédito', () => {
    expect(serieDe('BOLETA')).toBe('B001');
    expect(serieDe('FACTURA')).toBe('F001');
    expect(serieDe('NOTA_DE_CREDITO', 'BOLETA')).toBe('BC01');
    expect(serieDe('NOTA_DE_CREDITO', 'FACTURA')).toBe('FC01');
  });

  describe('adquirenteDelCobro', () => {
    it('sin factura es una boleta a nombre del titular con su DNI o carné de extranjería', () => {
      expect(adquirenteDelCobro(TITULAR, null)).toEqual({
        tipo: 'BOLETA',
        adquirente: {
          tipoDeDocumento: '1',
          numero: '60994046',
          nombre: 'ANA RÍOS TORRES',
          direccion: null,
        },
      });
      expect(
        adquirenteDelCobro(
          {
            ...TITULAR,
            tipoDeDocumento: 'CARNE_EXTRANJERIA',
            numero: '001234567',
          },
          null,
        ).adquirente?.tipoDeDocumento,
      ).toBe('4');
    });

    it('la boleta sin documento omite el adquirente aunque exista una cuenta', () => {
      expect(adquirenteDelCobro(TITULAR, null, true)).toEqual({
        tipo: 'BOLETA',
        adquirente: null,
      });
    });

    it('con factura es a la empresa, con su RUC, razón social y dirección', () => {
      const factura = {
        ruc: '20100066603',
        razonSocial: 'Deportes del Norte S.A.C.',
        direccion: 'Av. España 123, Trujillo',
      };

      expect(adquirenteDelCobro(TITULAR, factura)).toEqual({
        tipo: 'FACTURA',
        adquirente: {
          tipoDeDocumento: '6',
          numero: '20100066603',
          nombre: 'DEPORTES DEL NORTE S.A.C.',
          direccion: 'Av. España 123, Trujillo',
        },
      });
    });
  });

  it('la nota anula la operación si devuelve todo y, si devuelve una parte, disminuye el valor', () => {
    expect(motivoDeLaNota(Monto.crear('30'), Monto.crear('30'))).toBe('01');
    expect(motivoDeLaNota(Monto.crear('15'), Monto.crear('30'))).toBe('09');
  });

  it('el archivo se llama RUC-tipo-serie-número, como pide SUNAT', () => {
    expect(nombreDelArchivo('10609940463', 'BOLETA', 'B001', 12)).toBe(
      '10609940463-03-B001-12',
    );
    expect(nombreDelArchivo('10609940463', 'NOTA_DE_CREDITO', 'BC01', 1)).toBe(
      '10609940463-07-BC01-1',
    );
  });

  it('el QR lleva RUC, tipo, serie, número, IGV, total, fecha, documento del adquirente y valor resumen, separados por «|»', () => {
    const qr = contenidoDelQr({
      emisorRuc: '10609940463',
      tipo: 'BOLETA',
      serie: 'B001',
      numero: 12,
      igv: Monto.crear('4.58'),
      total: Monto.crear('30'),
      fechaDeEmision: '2026-12-04',
      adquirente: { tipoDeDocumento: '1', numero: '60994046' },
      valorResumen: 'aGFzaA==',
    });

    expect(qr).toBe(
      '10609940463|03|B001|12|4.58|30.00|2026-12-04|1|60994046|aGFzaA==|',
    );
  });

  it('el QR de una boleta sin documento conserva vacíos ambos campos del adquirente', () => {
    expect(
      contenidoDelQr({
        emisorRuc: '10609940463',
        tipo: 'BOLETA',
        serie: 'B001',
        numero: 12,
        igv: Monto.crear('4.58'),
        total: Monto.crear('30'),
        fechaDeEmision: '2026-12-04',
        adquirente: null,
        valorResumen: 'aGFzaA==',
      })
        .split('|')
        .slice(7, 10),
    ).toEqual(['', '', 'aGFzaA==']);
  });

  it('describe el turno con su cancha, fecha y horas en Lima y qué parte se paga', () => {
    const texto = descripcionDelTurno({
      cancha: 'Cancha 1',
      inicio: new Date('2026-12-06T00:00:00Z'),
      fin: new Date('2026-12-06T01:00:00Z'),
      conceptos: ['ADELANTO'],
    });

    expect(texto).toBe(
      'Alquiler de Cancha 1 el 05/12/2026 de 19:00 a 20:00 (adelanto)',
    );
    expect(
      descripcionDelTurno({
        cancha: 'Cancha 1',
        inicio: new Date('2026-12-06T00:00:00Z'),
        fin: new Date('2026-12-06T01:00:00Z'),
        conceptos: ['ADELANTO', 'SALDO'],
      }),
    ).toMatch(/\(adelanto y saldo\)$/);
  });

  it('describe el cobro de material con los artículos y limita a 250 caracteres', () => {
    expect(descripcionDelMaterial(['Balón (1)', 'Conos (2)'], 'LP-ABC123')).toBe(
      'Reposición de material deportivo: Balón (1), Conos (2) (reserva LP-ABC123)',
    );
    expect(descripcionDelMaterial([], 'LP-ABC123')).toBe(
      'Reposición de material deportivo (reserva LP-ABC123)',
    );
    const larga = descripcionDelMaterial(
      Array.from({ length: 20 }, (_, i) => `Artículo largo número ${i}`),
      'LP-ABC123',
    );
    expect(larga.length).toBeLessThanOrEqual(250);
  });
});
