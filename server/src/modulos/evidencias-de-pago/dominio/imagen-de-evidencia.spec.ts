import {
  TAMANO_MAXIMO_DE_EVIDENCIA,
  validarImagenDeEvidencia,
} from './imagen-de-evidencia';

const JPEG_VALIDO = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(200, 1),
]);
const PNG_VALIDO = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(200, 2),
]);
const WEBP_VALIDO = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBP'),
  Buffer.alloc(200, 3),
]);

describe('validarImagenDeEvidencia', () => {
  it('acepta JPEG, PNG y WebP por sus bytes mágicos reales y calcula su SHA-256', () => {
    const jpeg = validarImagenDeEvidencia(JPEG_VALIDO.toString('base64'));
    const png = validarImagenDeEvidencia(
      `data:image/png;base64,${PNG_VALIDO.toString('base64')}`,
    );
    const webp = validarImagenDeEvidencia(WEBP_VALIDO.toString('base64'));

    expect(jpeg.mime).toBe('image/jpeg');
    expect(jpeg.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(png.mime).toBe('image/png');
    expect(webp.mime).toBe('image/webp');
  });

  it('rechaza SVG, HTML, PDF o texto disfrazado aunque tenga prefijo de imagen', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const pdf = Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(200, 0)]);

    expect(() =>
      validarImagenDeEvidencia(`data:image/png;base64,${svg.toString('base64')}`),
    ).toThrow(/JPEG, PNG o WebP/i);
    expect(() => validarImagenDeEvidencia(pdf.toString('base64'))).toThrow(
      /JPEG, PNG o WebP/i,
    );
  });

  it('rechaza archivos vacíos, diminutos o mayores de 2 MB', () => {
    const enorme = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(TAMANO_MAXIMO_DE_EVIDENCIA + 1, 1),
    ]);

    expect(() => validarImagenDeEvidencia('')).toThrow(/captura/i);
    expect(() =>
      validarImagenDeEvidencia(Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64')),
    ).toThrow(/válida/i);
    expect(() => validarImagenDeEvidencia(enorme.toString('base64'))).toThrow(
      /2 MB/i,
    );
  });
});
