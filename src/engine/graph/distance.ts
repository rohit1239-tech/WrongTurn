// Every positive binary64 length is an integer multiple of 2^-1074 metres.
// Keep that integer local to the query. Graphs and route results stay JSON-safe.
const view = new DataView(new ArrayBuffer(8))
const leadingBit = 1n << 52n

export function distanceUnits(lengthM: number): bigint {
  if (!Number.isFinite(lengthM) || lengthM <= 0) throw new RangeError('Invalid corridor length')
  view.setFloat64(0, lengthM)
  const bits = view.getBigUint64(0)
  const exponent = bits >> 52n
  if (exponent === 0n) return bits // Subnormals already count the smallest units.

  // A normal number has an implicit leading 1. Biased exponent 1 uses the
  // same unit as subnormals and each subsequent exponent doubles that unit.
  const fraction = bits & (leadingBit - 1n)
  return (leadingBit | fraction) << (exponent - 1n)
}

export function metresFromUnits(units: bigint): number {
  if (units < 1n << 1023n) return Number(units) * Number.MIN_VALUE

  // The graph bound gives at most 1127 bits (53 + 1074). Remove 128 low
  // bits before converting to avoid Number overflow. Far below the 53
  // significant bits, keep one sticky bit so halfway cases round correctly.
  const high = units >> 128n
  const sticky = units === high << 128n ? 0n : 1n
  return Number(high | sticky) * 2 ** (128 - 1074)
}
