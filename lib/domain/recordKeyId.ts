/**
 * A text identity for an IndexedDB key that keeps the key's type, so the
 * number `5` and the string `"5"` differ. For React keys, de-duplication and
 * comparing keys (`isSameRecordKey`, which decides whether a session blocks a
 * delete). The database is always given the original key.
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

/**
 * Whether a stored value is this key. A date or array read from the database
 * is a new object each time, so `===` would not match it.
 */
export function isSameRecordKey(value: unknown, key: IDBValidKey): boolean {
  const tag = (x: unknown) => Object.prototype.toString.call(x);
  return (
    tag(value) === tag(key) &&
    recordKeyId(value as IDBValidKey) === recordKeyId(key)
  );
}
