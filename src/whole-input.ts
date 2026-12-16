/** Check the decimal spelling too: a value such as 1.00000000000000001
 * already looks integral by the time the browser returns valueAsNumber. */
export function wholeInput(raw: string, min: number, max: number) {
  const parsed = /^-?(\d*)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (!parsed || (!parsed[1] && !parsed[2])) return null;
  const [, whole, fraction = "", exponent = "0"] = parsed;
  const places = fraction.length - Number(exponent);
  if (places > 0 && /[1-9]/.test((whole + fraction).slice(-places)))
    return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n === 0 ? 0 : n;
}
