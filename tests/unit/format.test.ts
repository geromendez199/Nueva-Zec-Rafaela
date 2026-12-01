import { describe, expect, it } from 'vitest';
import { costCents, elapsedMinutes, formatMoney, isValidPlate, normalizePlate, splitMoney } from '@/lib/format';

const PRICE_PER_HOUR = 58168; // $581,68 por hora (tarifa oficial)

describe('costCents (cobro por minuto)', () => {
  it('30 minutos = $290,84', () => {
    expect(costCents(30, PRICE_PER_HOUR)).toBe(29084);
  });
  it('60 minutos = $581,68', () => {
    expect(costCents(60, PRICE_PER_HOUR)).toBe(58168);
  });
  it("1 minuto redondea al centavo más cercano", () => {
    expect(costCents(1, PRICE_PER_HOUR)).toBe(969); // 58168/60 = 969,47
  });
  it('0 minutos no cobra', () => {
    expect(costCents(0, PRICE_PER_HOUR)).toBe(0);
  });
});

describe('elapsedMinutes', () => {
  const start = '2026-12-01T12:00:00.000Z';
  const at = (ms: number) => Date.parse(start) + ms;
  it('mínimo 1 minuto aunque recién empiece', () => {
    expect(elapsedMinutes(start, at(0))).toBe(1);
  });
  it('fracción de minuto cuenta como minuto completo', () => {
    expect(elapsedMinutes(start, at(60_001))).toBe(2);
  });
  it('exactamente 60 segundos = 1 minuto', () => {
    expect(elapsedMinutes(start, at(60_000))).toBe(1);
  });
});

describe('formatMoney / splitMoney (es-AR)', () => {
  it('usa punto de miles y coma decimal', () => {
    expect(formatMoney(22333333)).toBe('$ 223.333,33');
  });
  it('muestra signo negativo y positivo cuando se pide', () => {
    expect(formatMoney(-58168)).toBe('-$ 581,68');
    expect(formatMoney(5000, { sign: true })).toBe('+$ 50,00');
  });
  it('splitMoney separa entero y decimales y nunca es negativo', () => {
    expect(splitMoney(1234567)).toEqual({ int: '12.345', dec: '67' });
    expect(splitMoney(-100)).toEqual({ int: '0', dec: '00' });
  });
});

describe('patentes', () => {
  it('normaliza mayúsculas y quita separadores', () => {
    expect(normalizePlate('ab 123-cd')).toBe('AB123CD');
  });
  it.each(['AAA123', 'AB123CD', '123ABC', 'A123BCD'])('acepta formato válido %s', (p) => {
    expect(isValidPlate(p)).toBe(true);
  });
  it.each(['AA12', 'ABCDEFG', '1234AB', '', 'AB-12'])('rechaza formato inválido "%s"', (p) => {
    expect(isValidPlate(p)).toBe(false);
  });
});
