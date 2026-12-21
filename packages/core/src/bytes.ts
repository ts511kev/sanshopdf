/**
 * Document bytes as a plain Uint8Array, whatever form they arrived in. Hosts pass bytes
 * through message channels that may turn a Uint8Array into an ArrayBuffer, another
 * typed array or DataView, a plain array, a serialised Node Buffer ({ type: "Buffer",
 * data: [...] }) or an index-keyed object; all of these are accepted.
 */
export function toBytes(d: unknown): Uint8Array {
  if (d instanceof Uint8Array) return d;
  if (d instanceof ArrayBuffer || (typeof SharedArrayBuffer !== "undefined" && d instanceof SharedArrayBuffer)) {
    return new Uint8Array(d);
  }
  if (ArrayBuffer.isView(d)) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  if (Array.isArray(d)) return Uint8Array.from(d);
  if (d && typeof d === "object") {
    const o = d as Record<string, unknown>;
    if (o.type === "Buffer" && Array.isArray(o.data)) return Uint8Array.from(o.data as number[]);
    if (typeof o.length === "number") return Uint8Array.from(d as ArrayLike<number>);
    const keys = Object.keys(o);
    if (keys.length && keys.every((k, i) => k === String(i))) return Uint8Array.from(keys, (k) => o[k] as number);
  }
  throw new TypeError("SanshoPDF: the document data is not a byte array");
}
