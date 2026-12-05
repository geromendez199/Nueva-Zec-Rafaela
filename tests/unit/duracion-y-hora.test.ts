import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDuration, formatTime } from '@/lib/format';

describe('formatDuration (cronómetro)', () => {
  it('menos de una hora muestra mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3599)).toBe('59:59');
  });
  it('una hora o más muestra h:mm:ss', () => {
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3723)).toBe('1:02:03');
  });
  it('no admite negativos ni fracciones de segundo', () => {
    expect(formatDuration(-5)).toBe('00:00');
    expect(formatDuration(61.9)).toBe('01:01');
  });
});

describe('formatTime / formatDateTime', () => {
  // Se construyen con la hora local para que el test no dependa de la zona horaria del runner.
  const iso = new Date(2026, 11, 4, 9, 5).toISOString();

  it('formatTime devuelve HH:mm en hora local', () => {
    expect(formatTime(iso)).toBe('09:05');
  });
  it('formatDateTime devuelve dd/mm/aaaa HH:mm', () => {
    expect(formatDateTime(iso)).toBe('04/12/2026 09:05');
  });
});
