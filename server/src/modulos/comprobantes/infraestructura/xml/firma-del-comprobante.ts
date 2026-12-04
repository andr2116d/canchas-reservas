import { SignedXml } from 'xml-crypto';

export interface CertificadoDelEmisor {
  certificado: string;
  llavePrivada: string;
}

const RSA_SHA256 = 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256';
const SHA256 = 'http://www.w3.org/2001/04/xmlenc#sha256';
const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';
const ENVOLVENTE = 'http://www.w3.org/2000/09/xmldsig#enveloped-signature';

/**
 * Firma el XML entero (XMLDSig envolvente, RSA-SHA256) dentro de su ExtensionContent, como lo
 * aceptó SUNAT. El valor resumen es el DigestValue, que va en el QR de la representación impresa.
 */
export function firmarComprobante(
  xml: string,
  { certificado, llavePrivada }: CertificadoDelEmisor,
): { xml: string; valorResumen: string } {
  const firma = new SignedXml({
    privateKey: llavePrivada,
    publicCert: certificado,
    signatureAlgorithm: RSA_SHA256,
    canonicalizationAlgorithm: C14N,
  });
  firma.addReference({
    xpath: '/*',
    transforms: [ENVOLVENTE],
    digestAlgorithm: SHA256,
    isEmptyUri: true,
  });
  firma.computeSignature(xml, {
    prefix: 'ds',
    attrs: { Id: 'SignatureSP' },
    location: {
      reference: "//*[local-name(.)='ExtensionContent']",
      action: 'append',
    },
  });
  const firmado = firma.getSignedXml();
  const valorResumen = /<ds:DigestValue>([^<]+)<\/ds:DigestValue>/.exec(
    firmado,
  )?.[1];
  if (!valorResumen) throw new Error('La firma no tiene valor resumen.');
  return { xml: firmado, valorResumen };
}
