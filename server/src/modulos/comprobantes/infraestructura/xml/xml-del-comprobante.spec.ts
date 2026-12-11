import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { desglosarIgv } from '../../dominio/montos-del-comprobante';
import {
  type ComprobanteParaFirmar,
  xmlDelComprobante,
} from './xml-del-comprobante';

const EMISOR = {
  ruc: '10609940463',
  razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
  direccion: 'Av. América Sur 1234, Trujillo',
};

const unaBoleta = (
  cambios: Partial<ComprobanteParaFirmar> = {},
): ComprobanteParaFirmar => ({
  tipo: 'BOLETA',
  serie: 'B001',
  numero: 12,
  fechaDeEmision: '2026-12-04',
  horaDeEmision: '15:30:00',
  emisor: EMISOR,
  adquirente: {
    tipoDeDocumento: '1',
    numero: '60994046',
    nombre: 'ANA RÍOS TORRES',
    direccion: null,
  },
  descripcion: 'Alquiler de Cancha 1 el 05/12/2026 de 19:00 a 20:00 (adelanto)',
  desglose: desglosarIgv(Monto.crear('30')),
  nota: null,
  ...cambios,
});

describe('XML del comprobante (UBL 2.1)', () => {
  it('una boleta es un Invoice tipo 03 con emisor, adquirente, IGV y total, lista para firmar', () => {
    const xml = xmlDelComprobante(unaBoleta());

    expect(xml).toContain(
      '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"',
    );
    expect(xml).toContain('<cbc:UBLVersionID>2.1</cbc:UBLVersionID>');
    expect(xml).toContain('<cbc:ID>B001-12</cbc:ID>');
    expect(xml).toContain(
      '<cbc:InvoiceTypeCode listID="0101">03</cbc:InvoiceTypeCode>',
    );
    expect(xml).toContain('<cbc:ID schemeID="6">10609940463</cbc:ID>');
    expect(xml).toContain('<cbc:ID schemeID="1">60994046</cbc:ID>');
    expect(xml).toContain(
      '<cbc:TaxAmount currencyID="PEN">4.58</cbc:TaxAmount>',
    );
    expect(xml).toContain(
      '<cbc:PayableAmount currencyID="PEN">30.00</cbc:PayableAmount>',
    );
    expect(xml).toContain('<![CDATA[TREINTA CON 00/100 SOLES]]>');
    expect(xml).toContain('<ext:ExtensionContent/>');
    expect(xml).not.toContain('PaymentTerms');
  });

  it('una factura es tipo 01, al RUC de la empresa y al contado', () => {
    const xml = xmlDelComprobante(
      unaBoleta({
        tipo: 'FACTURA',
        serie: 'F001',
        adquirente: {
          tipoDeDocumento: '6',
          numero: '20100066603',
          nombre: 'DEPORTES DEL NORTE S.A.C.',
          direccion: 'Av. España 123',
        },
      }),
    );

    expect(xml).toContain(
      '<cbc:InvoiceTypeCode listID="0101">01</cbc:InvoiceTypeCode>',
    );
    expect(xml).toContain('<cbc:ID schemeID="6">20100066603</cbc:ID>');
    expect(xml).toContain('<cbc:PaymentMeansID>Contado</cbc:PaymentMeansID>');
  });

  it('una nota de crédito es un CreditNote con el comprobante que modifica y su motivo', () => {
    const xml = xmlDelComprobante(
      unaBoleta({
        tipo: 'NOTA_DE_CREDITO',
        serie: 'BC01',
        numero: 3,
        desglose: desglosarIgv(Monto.crear('15')),
        nota: {
          modifica: { tipo: 'BOLETA', serie: 'B001', numero: 12 },
          motivo: '09',
          sustento: 'Devolución por la cancelación de la reserva',
        },
      }),
    );

    expect(xml).toContain(
      '<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"',
    );
    expect(xml).toContain(
      '<cbc:ReferenceID>B001-12</cbc:ReferenceID><cbc:ResponseCode>09</cbc:ResponseCode>',
    );
    expect(xml).toContain('<cbc:DocumentTypeCode>03</cbc:DocumentTypeCode>');
    expect(xml).toContain(
      '<cbc:CreditedQuantity unitCode="ZZ">1</cbc:CreditedQuantity>',
    );
    expect(xml).not.toContain('InvoiceTypeCode');
  });

  it('una boleta y su nota sin documento usan el consumidor final aceptado por SUNAT Beta', () => {
    const boleta = unaBoleta({ adquirente: null });
    const nota = unaBoleta({
      adquirente: null,
      tipo: 'NOTA_DE_CREDITO',
      serie: 'BC01',
      nota: {
        modifica: {
          tipo: 'BOLETA',
          serie: boleta.serie,
          numero: boleta.numero,
        },
        motivo: '01',
        sustento: 'Devolución de prueba',
      },
    });

    for (const documento of [boleta, nota]) {
      const xml = xmlDelComprobante(documento);
      expect(xml).toContain('<cbc:ID schemeID="-">-</cbc:ID>');
      expect(xml).toContain('<![CDATA[CONSUMIDOR FINAL]]>');
      expect(xml).not.toContain('60994046</cbc:ID>');
    }
  });

  it('un texto no puede cerrar su sección CDATA ni romper el XML', () => {
    const xml = xmlDelComprobante(
      unaBoleta({
        adquirente: {
          tipoDeDocumento: '1',
          numero: '60994046',
          nombre: 'ANA ]]><x/> RÍOS',
          direccion: null,
        },
      }),
    );

    expect(xml).toContain('<![CDATA[ANA <x/> RÍOS]]>');
  });
});
