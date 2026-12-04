import type { DesgloseDelIgv } from '../../dominio/montos-del-comprobante';
import { montoEnLetras } from '../../dominio/montos-del-comprobante';
import {
  type Adquirente,
  CODIGO_DEL_TIPO,
  type MotivoDeLaNota,
  type TipoDeComprobante,
} from '../../dominio/comprobante';

export interface Emisor {
  ruc: string;
  razonSocial: string;
  direccion: string;
}

/** Lo que va en el XML de una boleta, factura o nota de crédito antes de firmarlo. */
export interface ComprobanteParaFirmar {
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  fechaDeEmision: string;
  horaDeEmision: string;
  emisor: Emisor;
  adquirente: Adquirente;
  descripcion: string;
  desglose: DesgloseDelIgv;
  nota: {
    modifica: { tipo: 'BOLETA' | 'FACTURA'; serie: string; numero: number };
    motivo: MotivoDeLaNota;
    sustento: string;
  } | null;
}

const ESPACIOS = {
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
};

/** Un texto libre dentro de CDATA: sin «]]>», que cerraría la sección. */
const texto = (valor: string) => `<![CDATA[${valor.replaceAll(']]>', '')}]]>`;
const soles = (etiqueta: string, monto: { enSoles(): string }) =>
  `<cbc:${etiqueta} currencyID="PEN">${monto.enSoles()}</cbc:${etiqueta}>`;

function partes(c: ComprobanteParaFirmar) {
  const { emisor, adquirente, desglose } = c;
  const impuesto = `<cac:TaxScheme><cbc:ID>1000</cbc:ID><cbc:Name>IGV</cbc:Name><cbc:TaxTypeCode>VAT</cbc:TaxTypeCode></cac:TaxScheme>`;
  return {
    firma: `<cac:Signature><cbc:ID>${emisor.ruc}</cbc:ID><cac:SignatoryParty><cac:PartyIdentification><cbc:ID>${emisor.ruc}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name>${texto(emisor.razonSocial)}</cbc:Name></cac:PartyName></cac:SignatoryParty><cac:DigitalSignatureAttachment><cac:ExternalReference><cbc:URI>#SignatureSP</cbc:URI></cac:ExternalReference></cac:DigitalSignatureAttachment></cac:Signature>`,
    emisor: `<cac:AccountingSupplierParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="6">${emisor.ruc}</cbc:ID></cac:PartyIdentification><cac:PartyName><cbc:Name>${texto('La Previa')}</cbc:Name></cac:PartyName><cac:PartyLegalEntity><cbc:RegistrationName>${texto(emisor.razonSocial)}</cbc:RegistrationName><cac:RegistrationAddress><cbc:AddressTypeCode>0000</cbc:AddressTypeCode><cac:AddressLine><cbc:Line>${texto(emisor.direccion)}</cbc:Line></cac:AddressLine></cac:RegistrationAddress></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>`,
    adquirente: `<cac:AccountingCustomerParty><cac:Party><cac:PartyIdentification><cbc:ID schemeID="${adquirente.tipoDeDocumento}">${adquirente.numero}</cbc:ID></cac:PartyIdentification><cac:PartyLegalEntity><cbc:RegistrationName>${texto(adquirente.nombre)}</cbc:RegistrationName>${adquirente.direccion ? `<cac:RegistrationAddress><cac:AddressLine><cbc:Line>${texto(adquirente.direccion)}</cbc:Line></cac:AddressLine></cac:RegistrationAddress>` : ''}</cac:PartyLegalEntity></cac:Party></cac:AccountingCustomerParty>`,
    impuestos: `<cac:TaxTotal>${soles('TaxAmount', desglose.igv)}<cac:TaxSubtotal>${soles('TaxableAmount', desglose.valorDeVenta)}${soles('TaxAmount', desglose.igv)}<cac:TaxCategory>${impuesto}</cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>`,
    linea: (cantidad: string) =>
      `<cbc:ID>1</cbc:ID>${cantidad}${soles('LineExtensionAmount', desglose.valorDeVenta)}<cac:PricingReference><cac:AlternativeConditionPrice>${soles('PriceAmount', desglose.total)}<cbc:PriceTypeCode>01</cbc:PriceTypeCode></cac:AlternativeConditionPrice></cac:PricingReference><cac:TaxTotal>${soles('TaxAmount', desglose.igv)}<cac:TaxSubtotal>${soles('TaxableAmount', desglose.valorDeVenta)}${soles('TaxAmount', desglose.igv)}<cac:TaxCategory><cbc:Percent>18.00</cbc:Percent><cbc:TaxExemptionReasonCode>10</cbc:TaxExemptionReasonCode>${impuesto}</cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal><cac:Item><cbc:Description>${texto(c.descripcion)}</cbc:Description></cac:Item><cac:Price>${soles('PriceAmount', desglose.valorDeVenta)}</cac:Price>`,
  };
}

const cabecera = (raiz: string, c: ComprobanteParaFirmar) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<${raiz} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${raiz}-2" xmlns:cac="${ESPACIOS.cac}" xmlns:cbc="${ESPACIOS.cbc}" xmlns:ds="${ESPACIOS.ds}" xmlns:ext="${ESPACIOS.ext}"><ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent/></ext:UBLExtension></ext:UBLExtensions><cbc:UBLVersionID>2.1</cbc:UBLVersionID><cbc:CustomizationID>2.0</cbc:CustomizationID><cbc:ID>${c.serie}-${c.numero}</cbc:ID><cbc:IssueDate>${c.fechaDeEmision}</cbc:IssueDate><cbc:IssueTime>${c.horaDeEmision}</cbc:IssueTime>`;

/**
 * El XML UBL 2.1 de la boleta, factura o nota de crédito, como lo describen las guías de SUNAT y
 * como lo aceptó su servicio de pruebas. Deja el lugar de la firma vacío.
 */
export function xmlDelComprobante(c: ComprobanteParaFirmar): string {
  const p = partes(c);
  const total = `<cbc:Note languageLocaleID="1000">${texto(montoEnLetras(c.desglose.total))}</cbc:Note><cbc:DocumentCurrencyCode>PEN</cbc:DocumentCurrencyCode>`;
  if (c.nota) {
    const { modifica, motivo, sustento } = c.nota;
    const referencia = `${modifica.serie}-${modifica.numero}`;
    return `${cabecera('CreditNote', c)}${total}<cac:DiscrepancyResponse><cbc:ReferenceID>${referencia}</cbc:ReferenceID><cbc:ResponseCode>${motivo}</cbc:ResponseCode><cbc:Description>${texto(sustento)}</cbc:Description></cac:DiscrepancyResponse><cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${referencia}</cbc:ID><cbc:DocumentTypeCode>${CODIGO_DEL_TIPO[modifica.tipo]}</cbc:DocumentTypeCode></cac:InvoiceDocumentReference></cac:BillingReference>${p.firma}${p.emisor}${p.adquirente}${p.impuestos}<cac:LegalMonetaryTotal>${soles('PayableAmount', c.desglose.total)}</cac:LegalMonetaryTotal><cac:CreditNoteLine>${p.linea('<cbc:CreditedQuantity unitCode="ZZ">1</cbc:CreditedQuantity>')}</cac:CreditNoteLine></CreditNote>`;
  }
  const alContado =
    c.tipo === 'FACTURA'
      ? '<cac:PaymentTerms><cbc:ID>FormaPago</cbc:ID><cbc:PaymentMeansID>Contado</cbc:PaymentMeansID></cac:PaymentTerms>'
      : '';
  return `${cabecera('Invoice', c)}<cbc:InvoiceTypeCode listID="0101">${CODIGO_DEL_TIPO[c.tipo]}</cbc:InvoiceTypeCode>${total}${p.firma}${p.emisor}${p.adquirente}${alContado}${p.impuestos}<cac:LegalMonetaryTotal>${soles('LineExtensionAmount', c.desglose.valorDeVenta)}${soles('TaxInclusiveAmount', c.desglose.total)}${soles('PayableAmount', c.desglose.total)}</cac:LegalMonetaryTotal><cac:InvoiceLine>${p.linea('<cbc:InvoicedQuantity unitCode="ZZ">1</cbc:InvoicedQuantity>')}</cac:InvoiceLine></Invoice>`;
}
