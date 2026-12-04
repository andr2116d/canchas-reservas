// La ventana de la verificación del banco (3DS) vuelve aquí al terminar, dentro de su iframe en la
// página de pago; la biblioteca de Culqi sigue desde la página. No se lee ni se muestra lo recibido.
const PAGINA = '<!doctype html><html lang="es"><meta charset="utf-8"><title>Verificación del banco</title></html>';

function paginaVacia(): Response {
  return new Response(PAGINA, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export const GET = paginaVacia;
export const POST = paginaVacia;
