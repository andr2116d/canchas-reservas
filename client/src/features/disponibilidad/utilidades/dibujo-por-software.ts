const POR_SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/**
 * Si el motor de WebGL dibuja sin GPU: Chrome no lo avisa con `failIfMajorPerformanceCaveat` y en un
 * equipo viejo el 3D iría lento. Sin nombre (el navegador lo oculta) no se descarta.
 */
export const esDibujoPorSoftware = (nombreDelMotor: string | undefined) => POR_SOFTWARE.test(nombreDelMotor ?? "");
