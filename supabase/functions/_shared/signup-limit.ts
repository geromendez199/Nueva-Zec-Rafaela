// Lógica pura del alta de ciudadanos: validación del cuerpo, IP del cliente y límite por origen.
// Sin dependencias de Deno para poder testearla con Vitest.

export const MAX_SIGNUP_ATTEMPTS_PER_HOUR = 5;
export const SIGNUP_WINDOW_MS = 60 * 60 * 1000;

export type SignupInput = {
  dni: string;
  password: string;
  fullName: string;
  phone: string;
  plate: string;
};

export type ValidationResult = { ok: true; value: SignupInput } | { ok: false; error: string };

const MAX_FIELD_LENGTH = 200;

export function validateSignupBody(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Datos inválidos' };
  const b = body as Record<string, unknown>;
  const fields = ['dni', 'password', 'fullName', 'phone', 'plate'] as const;
  for (const f of fields) {
    if (typeof b[f] !== 'string') return { ok: false, error: 'Datos inválidos' };
    if ((b[f] as string).length > MAX_FIELD_LENGTH) return { ok: false, error: 'Datos inválidos' };
  }
  const value: SignupInput = {
    dni: (b.dni as string).trim(),
    password: b.password as string,
    fullName: (b.fullName as string).trim(),
    phone: (b.phone as string).trim(),
    plate: (b.plate as string).trim(),
  };
  return { ok: true, value };
}

/** IP del cliente detrás del proxy de Supabase. Devuelve null si no hay ninguna. */
export function clientIp(headers: { get(name: string): string | null }): string | null {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const real = headers.get('x-real-ip')?.trim();
  return real || null;
}

export function isRateLimited(attemptsInWindow: number): boolean {
  return attemptsInWindow >= MAX_SIGNUP_ATTEMPTS_PER_HOUR;
}

/** SHA-256 hex de `salt:ip`. Así la tabla no guarda IPs en claro. */
export async function hashIp(ip: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
