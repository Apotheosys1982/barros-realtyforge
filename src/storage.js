import { sample } from "./workspace.js";
const connection = new Promise((resolve, reject) => {
  const req = indexedDB.open("RealtyForge-evaluation-1", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("workspaces");
  req.onerror = () => reject(req.error);
  req.onsuccess = () => resolve(req.result);
});
// One atomic replacement alongside its receipt. Never retry a stale mutation.
export async function disk(next, expected, key = "active") {
  const db = await connection;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspaces", "readwrite"),
      store = tx.objectStore("workspaces"),
      get = store.get(key);
    let result;
    tx.onabort = () =>
      reject(
        tx.error || Error("Workspace changed. Reload before trying again."),
      );
    tx.oncomplete = () => resolve(result);
    get.onsuccess = () => {
      const old = get.result;
      if (
        next &&
        (expected
          ? old?.workspace !== expected.workspace || old?.rev !== expected.rev
          : !!old)
      ) {
        tx.abort();
        return;
      }
      result = next || old || sample();
      if (next || !old) store.put(result, key);
    };
  });
}
