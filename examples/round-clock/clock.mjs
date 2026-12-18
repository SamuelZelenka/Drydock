export function formatClock(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0) {
    throw new RangeError('seconds must be a nonnegative integer');
  }

  const total = BigInt(seconds);
  const minutes = total / 60n;
  const remainder = String(total % 60n).padStart(2, '0');
  return `${minutes}:${remainder}`;
}
