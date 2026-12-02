/**
 * A text identity for an IndexedDB key that keeps the key's type, so the
 * number `5` and the string `"5"` differ. Only for React keys and
 * de-duplication: the database is always given the original key.
 */
export function recordKeyId(key: IDBValidKey): string {
  if (Array.isArray(key)) {
    return `array:${JSON.stringify(key.map(recordKeyId))}`;
  }
  if (key instanceof Date) {
    return `date:${key.getTime()}`;
  }
  if (typeof key === "object") {
    const bytes = ArrayBuffer.isView(key)
      ? new Uint8Array(key.buffer, key.byteOffset, key.byteLength)
      : new Uint8Array(key);
    return `binary:${bytes.join(",")}`;
  }
  return `${typeof key}:${key}`;
}
