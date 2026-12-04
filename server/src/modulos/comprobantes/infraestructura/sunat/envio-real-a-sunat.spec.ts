import { Monto } from '../../../../compartido/dominio/monto.value-object';
import {
  CERTIFICADO_DE_PRUEBA,
  LLAVE_DE_PRUEBA,
} from '../../../../../test/comprobantes/fabricas/certificado-de-prueba';
import { nombreDelArchivo } from '../../dominio/comprobante';
import { desglosarIgv } from '../../dominio/montos-del-comprobante';
import { firmarComprobante } from '../xml/firma-del-comprobante';
import {
  type ComprobanteParaFirmar,
  xmlDelComprobante,
} from '../xml/xml-del-comprobante';
import { enviarASunat } from './envio-a-sunat';

// Contra el servicio de pruebas de SUNAT, de verdad: SUNAT_REAL=1 npm test -w server -- envio-real-a-sunat
const contraSunat = process.env.SUNAT_REAL ? describe : describe.skip;
const RUC = '10609940463';
const CREDENCIALES = {
  url: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
  usuario: `${RUC}MODDATOS`,
  clave: 'MODDATOS',
};
const numero = Math.floor(Date.now() / 1000) % 99_999_999;

const base = (
  cambios: Partial<ComprobanteParaFirmar>,
): ComprobanteParaFirmar => ({
  tipo: 'BOLETA',
  serie: 'B001',
  numero,
  fechaDeEmision: new Date().toISOString().slice(0, 10),
  horaDeEmision: '12:00:00',
  emisor: {
    ruc: RUC,
    razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
    direccion: 'Trujillo',
  },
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

const pausa = () => new Promise((listo) => setTimeout(listo, 3000));

async function enviar(comprobante: ComprobanteParaFirmar) {
  await pausa();
  const { xml } = firmarComprobante(xmlDelComprobante(comprobante), {
    certificado: CERTIFICADO_DE_PRUEBA,
    llavePrivada: LLAVE_DE_PRUEBA,
  });
  return enviarASunat(
    nombreDelArchivo(
      RUC,
      comprobante.tipo,
      comprobante.serie,
      comprobante.numero,
    ),
    xml,
    CREDENCIALES,
  );
}

contraSunat('Comprobantes en el servicio de pruebas de SUNAT', () => {
  jest.setTimeout(60_000);

  it('acepta la boleta, la factura y la nota de crédito que arma La Previa', async () => {
    const boleta = await enviar(base({}));
    const factura = await enviar(
      base({
        tipo: 'FACTURA',
        serie: 'F001',
        adquirente: {
          tipoDeDocumento: '6',
          numero: '20100066603',
          nombre: 'EMPRESA DE PRUEBA S.A.C.',
          direccion: 'Av. España 123, Trujillo',
        },
      }),
    );
    const nota = await enviar(
      base({
        tipo: 'NOTA_DE_CREDITO',
        serie: 'BC01',
        desglose: desglosarIgv(Monto.crear('15')),
        nota: {
          modifica: { tipo: 'BOLETA', serie: 'B001', numero },
          motivo: '09',
          sustento: 'Devolución por la cancelación de la reserva',
        },
      }),
    );

    expect(
      [boleta, factura, nota].map((respuesta) => [
        respuesta.tipo,
        respuesta.descripcion,
      ]),
    ).toEqual([
      ['ACEPTADO', `La Boleta numero B001-${numero}, ha sido aceptada`],
      ['ACEPTADO', `La Factura numero F001-${numero}, ha sido aceptada`],
      [
        'ACEPTADO',
        `La Nota de Credito numero BC01-${numero}, ha sido aceptada`,
      ],
    ]);
  });
});
