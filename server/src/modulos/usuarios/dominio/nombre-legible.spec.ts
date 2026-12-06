import { nombreLegible } from './nombre-legible';

describe('nombreLegible', () => {
  it('pone mayúscula inicial a cada palabra de un nombre en mayúsculas', () => {
    expect(nombreLegible('JUAN CARLOS')).toBe('Juan Carlos');
  });

  it('deja en minúscula las partículas que no van al inicio', () => {
    expect(nombreLegible('MARIA DEL CARMEN')).toBe('Maria del Carmen');
    expect(nombreLegible('PEREZ DE LA CRUZ')).toBe('Perez de la Cruz');
  });

  it('pone mayúscula a la partícula cuando abre el nombre', () => {
    expect(nombreLegible('DE LA CRUZ QUISPE')).toBe('De la Cruz Quispe');
  });

  it('respeta la eñe, las tildes, los guiones y los apóstrofos', () => {
    expect(nombreLegible('PEÑA ÁVILA')).toBe('Peña Ávila');
    expect(nombreLegible('GARCIA-PEREZ')).toBe('Garcia-Perez');
    expect(nombreLegible("D'ANGELO")).toBe("D'Angelo");
  });

  it('quita los espacios de sobra', () => {
    expect(nombreLegible('  ROSA   MARIA ')).toBe('Rosa Maria');
  });
});
