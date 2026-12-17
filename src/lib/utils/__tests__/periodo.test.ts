import { describe, expect, it } from 'vitest';
import { deslocarDias, rotuloPeriodo, semanaDe } from '../periodo';
import { parseDataLocal, hojeISO } from '../date';

describe('semanaDe', () => {
  it('quinta-feira 17/12/2026 → segunda 14/12 a domingo 20/12', () => {
    expect(semanaDe('2026-12-17')).toEqual({ inicio: '2026-12-14', fim: '2026-12-20' });
  });
  it('domingo pertence à semana que termina nele', () => {
    expect(semanaDe('2026-12-20')).toEqual({ inicio: '2026-12-14', fim: '2026-12-20' });
  });
  it('atravessa virada de ano', () => {
    expect(semanaDe('2026-12-31')).toEqual({ inicio: '2026-12-28', fim: '2027-01-03' });
  });
});

describe('deslocarDias', () => {
  it('soma e subtrai dias sem andar para trás por fuso', () => {
    expect(deslocarDias('2026-12-14', 7)).toBe('2026-12-21');
    expect(deslocarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('rotuloPeriodo', () => {
  it('mesmo ano', () => expect(rotuloPeriodo('2026-12-14', '2026-12-20')).toBe('de 14/12 a 20/12/2026'));
  it('anos diferentes', () => expect(rotuloPeriodo('2026-12-28', '2027-01-03')).toBe('de 28/12/2026 a 03/01/2027'));
  it('um dia só', () => expect(rotuloPeriodo('2026-12-14', '2026-12-14')).toBe('dia 14/12/2026'));
});

describe('datas locais', () => {
  it('parseDataLocal mantém o dia', () => expect(parseDataLocal('2026-06-27').getDate()).toBe(27));
  it('hojeISO tem formato YYYY-MM-DD', () => expect(hojeISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/));
});
