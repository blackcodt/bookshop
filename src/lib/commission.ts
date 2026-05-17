// Commission engine: floor((price / divisor) / step) * step
// Default: divisor=3, step=100 -> 88->0, 99->0, 288->200, 900->300
export function calcCommission(price: number, divisor = 3, step = 100): number {
  if (!price || price <= 0) return 0;
  const share = price / divisor;
  return Math.floor(share / step) * step;
}
