export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function parsePrice(value) {
  const normalized = String(value ?? '').replace(/\s/g, '').replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? round2(parsed) : NaN;
}
