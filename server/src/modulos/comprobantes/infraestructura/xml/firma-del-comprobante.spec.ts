import { SignedXml } from 'xml-crypto';
import {
  CERTIFICADO_DE_PRUEBA,
  LLAVE_DE_PRUEBA,
  LLAVE_PUBLICA_DE_PRUEBA,
} from '../../../../../test/comprobantes/fabricas/certificado-de-prueba';
import { firmarComprobante } from './firma-del-comprobante';

const XML =
  '<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent/></ext:UBLExtension></ext:UBLExtensions><cbc:ID>B001-1</cbc:ID></Invoice>';

/** Verifica la firma con la llave pública, como lo haría SUNAT. */
function verificar(xml: string): boolean {
  const verificacion = new SignedXml({ publicCert: LLAVE_PUBLICA_DE_PRUEBA });
  verificacion.loadSignature(
    /<ds:Signature[\s\S]*<\/ds:Signature>/.exec(xml)![0],
  );
  try {
    return verificacion.checkSignature(xml);
  } catch {
    return false;
  }
}

describe('Firma del comprobante', () => {
  it('firma todo el documento dentro de ExtensionContent y da el valor resumen', () => {
    const { xml, valorResumen } = firmarComprobante(XML, {
      certificado: CERTIFICADO_DE_PRUEBA,
      llavePrivada: LLAVE_DE_PRUEBA,
    });

    expect(xml).toMatch(
      /<ext:ExtensionContent><ds:Signature [^>]*Id="SignatureSP"/,
    );
    expect(xml).toContain(`<ds:DigestValue>${valorResumen}</ds:DigestValue>`);
    expect(verificar(xml)).toBe(true);
  });

  it('un documento firmado y cambiado después ya no verifica', () => {
    const { xml } = firmarComprobante(XML, {
      certificado: CERTIFICADO_DE_PRUEBA,
      llavePrivada: LLAVE_DE_PRUEBA,
    });
    const cambiado = xml.replace('B001-1', 'B001-2');

    expect(verificar(cambiado)).toBe(false);
  });
});
