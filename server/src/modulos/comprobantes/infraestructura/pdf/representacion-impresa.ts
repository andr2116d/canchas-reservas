import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { ComprobanteParaImprimir } from '../../aplicacion/comprobantes-del-titular.port';
import { contenidoDelQr } from '../../dominio/comprobante';
import type { Emisor } from '../../dominio/comprobante-para-firmar';
import { montoEnLetras } from '../../dominio/montos-del-comprobante';

const TITULO = {
  BOLETA: 'BOLETA DE VENTA ELECTRÓNICA',
  FACTURA: 'FACTURA ELECTRÓNICA',
  NOTA_DE_CREDITO: 'NOTA DE CRÉDITO ELECTRÓNICA',
} as const;
const NOMBRE = {
  BOLETA: 'Boleta de Venta Electrónica',
  FACTURA: 'Factura Electrónica',
  NOTA_DE_CREDITO: 'Nota de Crédito Electrónica',
} as const;
const DOCUMENTO = {
  '1': 'DNI',
  '4': 'CARNÉ DE EXTRANJERÍA',
  '6': 'RUC',
} as const;
const MOTIVO = {
  '01': 'Anulación de la operación',
  '09': 'Disminución en el valor',
} as const;

/** Qué dice SUNAT del comprobante, al pie de la representación impresa. */
function estadoEnSunat(
  estado: ComprobanteParaImprimir['estado'],
  entorno: 'PRUEBAS' | 'PRODUCCION',
): string {
  if (estado === 'POR_ENVIAR') return 'Pendiente de envío a SUNAT';
  if (estado === 'RECHAZADO') return 'Rechazado por SUNAT';
  return entorno === 'PRUEBAS'
    ? 'Validado por SUNAT · ambiente de pruebas'
    : 'Aceptado por SUNAT';
}

function cabecera(
  pdf: PDFKit.PDFDocument,
  c: ComprobanteParaImprimir,
  emisor: Emisor,
) {
  pdf
    .font('Helvetica-Bold')
    .fontSize(14)
    .text(emisor.razonSocial, 40, 40, { width: 300 });
  pdf
    .font('Helvetica')
    .fontSize(9)
    .text('La Previa · Alquiler de canchas de fútbol', { width: 300 })
    .text(emisor.direccion, { width: 300 });
  pdf.rect(360, 36, 195, 70).stroke();
  pdf
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(`RUC ${emisor.ruc}`, 360, 46, { width: 195, align: 'center' });
  pdf.text(TITULO[c.tipo], { width: 195, align: 'center' });
  pdf.text(`${c.serie}-${String(c.numero).padStart(8, '0')}`, {
    width: 195,
    align: 'center',
  });
}

function adquirente(pdf: PDFKit.PDFDocument, c: ComprobanteParaImprimir) {
  pdf
    .font('Helvetica')
    .fontSize(9)
    .text(
      `Fecha de emisión: ${c.fechaDeEmision.split('-').reverse().join('/')}`,
      40,
      125,
    );
  if (c.adquirente) {
    pdf.text(
      `${c.tipo === 'FACTURA' ? 'Razón social' : 'Señor(es)'}: ${c.adquirente.nombre}`,
    );
    pdf.text(
      `${DOCUMENTO[c.adquirente.tipoDeDocumento]}: ${c.adquirente.numero}`,
    );
    if (c.adquirente.direccion)
      pdf.text(`Dirección: ${c.adquirente.direccion}`);
  } else {
    pdf.text('Consumidor final · Sin documento de identidad');
  }
  pdf.text('Moneda: Soles');
  if (c.modifica)
    pdf.text(
      `Documento que modifica: ${NOMBRE[c.modifica.tipo]} ${c.modifica.serie}-${String(c.modifica.numero).padStart(8, '0')} · Motivo: ${MOTIVO[c.modifica.motivo]}`,
    );
}

function detalle(pdf: PDFKit.PDFDocument, c: ComprobanteParaImprimir) {
  const y = 215;
  pdf.rect(40, y, 515, 18).fill('#eeeeee').fillColor('black');
  pdf.font('Helvetica-Bold').fontSize(9);
  pdf
    .text('Cant.', 46, y + 5)
    .text('Unidad', 80, y + 5)
    .text('Descripción', 140, y + 5)
    .text('Valor unitario', 400, y + 5)
    .text('Importe', 490, y + 5);
  pdf
    .font('Helvetica')
    .text('1', 46, y + 26)
    .text('Servicio', 80, y + 26)
    .text(c.descripcion, 140, y + 26, { width: 250 });
  pdf
    .text(c.valorDeVenta.enSoles(), 400, y + 26)
    .text(c.valorDeVenta.enSoles(), 490, y + 26);
  const totales: [string, string][] = [
    ['Op. gravada', c.valorDeVenta.enSoles()],
    ['IGV 18 %', c.igv.enSoles()],
    ['Importe total', c.total.enSoles()],
  ];
  totales.forEach(([concepto, monto], indice) => {
    pdf
      .font(indice === 2 ? 'Helvetica-Bold' : 'Helvetica')
      .text(`${concepto}: S/ ${monto}`, 380, y + 70 + indice * 14, {
        width: 175,
        align: 'right',
      });
  });
  pdf
    .font('Helvetica')
    .text(`SON: ${montoEnLetras(c.total)}`, 40, y + 120, { width: 515 });
}

/**
 * La representación impresa del comprobante en PDF: emisor, adquirente, detalle con IGV, importe en
 * letras y, en la parte inferior, el QR de SUNAT con su valor resumen (RS 113-2018, anexo C).
 */
export async function representacionImpresa(
  c: ComprobanteParaImprimir,
  emisor: Emisor,
  entorno: 'PRUEBAS' | 'PRODUCCION',
): Promise<Buffer> {
  const qr = await QRCode.toBuffer(
    contenidoDelQr({ ...c, emisorRuc: emisor.ruc }),
    { errorCorrectionLevel: 'Q', type: 'png', margin: 1, width: 150 },
  );
  const pdf = new PDFDocument({
    size: 'A4',
    margin: 40,
    info: {
      Title: `${NOMBRE[c.tipo]} ${c.serie}-${c.numero}`,
      Author: emisor.razonSocial,
    },
  });
  const partes: Buffer[] = [];
  pdf.on('data', (parte: Buffer) => partes.push(parte));
  const listo = new Promise<Buffer>((resolver) =>
    pdf.on('end', () => resolver(Buffer.concat(partes))),
  );
  cabecera(pdf, c, emisor);
  adquirente(pdf, c);
  detalle(pdf, c);
  pdf.image(qr, 40, 400, { width: 110 });
  pdf
    .fontSize(8)
    .text(`Representación impresa de la ${NOMBRE[c.tipo]}`, 165, 410, {
      width: 390,
    });
  pdf.text(`Valor resumen: ${c.valorResumen}`, { width: 390 });
  pdf
    .font('Helvetica-Bold')
    .text(estadoEnSunat(c.estado, entorno), { width: 390 });
  pdf.end();
  return listo;
}
