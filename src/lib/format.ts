/** "$ 2.233,33" — formato argentino, sin depender de Intl. */
export function formatMoney(cents: number, opts: { sign?: boolean } = {}): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const pesos = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, '0');
  const int = String(pesos).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = negative ? '-' : opts.sign ? '+' : '';
  return `${sign}$ ${int},${dec}`;
}

export function splitMoney(cents: number): { int: string; dec: string } {
  const abs = Math.max(0, Math.round(cents));
  return {
    int: String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
    dec: String(abs % 100).padStart(2, '0'),
  };
}

const PLATE_RE = /^([A-Z]{3}[0-9]{3}|[A-Z]{2}[0-9]{3}[A-Z]{2}|[0-9]{3}[A-Z]{3}|[A-Z][0-9]{3}[A-Z]{3})$/;

export const normalizePlate = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
export const isValidPlate = (v: string) => PLATE_RE.test(normalizePlate(v));

/** Minutos consumidos, fraccionado por minuto (mismo criterio que el servidor). */
export function elapsedMinutes(startedAt: string, now = Date.now()): number {
  const ms = now - new Date(startedAt).getTime();
  return Math.max(1, Math.ceil(ms / 60000));
}

export function costCents(minutes: number, pricePerHourCents: number): number {
  return Math.round((minutes * pricePerHourCents) / 60);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
