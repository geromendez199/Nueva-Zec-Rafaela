import { describe, expect, it } from 'vitest';
import {
  MAX_SIGNUP_ATTEMPTS_PER_HOUR,
  clientIp,
  hashIp,
  isRateLimited,
  validateSignupBody,
} from '../../supabase/functions/_shared/signup-limit';

const valid = { dni: '30111222', password: 'clave123', fullName: 'Ana Test', phone: '3411234567', plate: 'AB123CD' };

describe('validateSignupBody', () => {
  it('acepta un cuerpo completo y recorta espacios', () => {
    const r = validateSignupBody({ ...valid, fullName: '  Ana Test  ' });
    expect(r).toEqual({ ok: true, value: { ...valid, fullName: 'Ana Test' } });
  });
  it('rechaza cuerpos que no son objetos', () => {
    expect(validateSignupBody(null).ok).toBe(false);
    expect(validateSignupBody('texto').ok).toBe(false);
  });
  it('rechaza campos faltantes o de tipo incorrecto', () => {
    expect(validateSignupBody({ ...valid, dni: undefined }).ok).toBe(false);
    expect(validateSignupBody({ ...valid, phone: 3411234567 }).ok).toBe(false);
  });
  it('rechaza campos excesivamente largos', () => {
    expect(validateSignupBody({ ...valid, fullName: 'x'.repeat(201) }).ok).toBe(false);
  });
});

describe('clientIp', () => {
  const h = (init: Record<string, string>) => new Headers(init);
  it('toma la primera IP de x-forwarded-for', () => {
    expect(clientIp(h({ 'x-forwarded-for': '190.1.2.3, 10.0.0.1' }))).toBe('190.1.2.3');
  });
  it('usa x-real-ip si no hay x-forwarded-for', () => {
    expect(clientIp(h({ 'x-real-ip': '190.9.9.9' }))).toBe('190.9.9.9');
  });
  it('devuelve null si no hay IP', () => {
    expect(clientIp(h({}))).toBeNull();
  });
});

describe('isRateLimited', () => {
  it('permite hasta el máximo menos uno', () => {
    expect(isRateLimited(MAX_SIGNUP_ATTEMPTS_PER_HOUR - 1)).toBe(false);
  });
  it('bloquea al llegar al máximo', () => {
    expect(isRateLimited(MAX_SIGNUP_ATTEMPTS_PER_HOUR)).toBe(true);
  });
});

describe('hashIp', () => {
  it('es determinístico, de 64 caracteres hex, y no contiene la IP', async () => {
    const a = await hashIp('190.1.2.3', 'salt-x');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(await hashIp('190.1.2.3', 'salt-x'));
    expect(a).not.toContain('190');
  });
  it('cambia con la sal y con la IP', async () => {
    const base = await hashIp('190.1.2.3', 'salt-x');
    expect(await hashIp('190.1.2.3', 'salt-y')).not.toBe(base);
    expect(await hashIp('190.1.2.4', 'salt-x')).not.toBe(base);
  });
});
