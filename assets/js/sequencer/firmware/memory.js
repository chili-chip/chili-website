// Keeps the memory of a ChiliLoop in the browser (IndexedDB), so loops and samples survive a reload.
//
//   const memory = await Memory.open();
//   const loop = await ChiliLoop.create({ saved: memory.saved });
//   memory.keep(loop.changes());        // now and then

const STORE = 'sectors';

const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export class Memory {
  /** Without storage, as in some private windows, everything still works and nothing is kept. */
  static async open(name = 'chili-loop') {
    try {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      const db = await done(request);
      const store = db.transaction(STORE).objectStore(STORE);
      const [offsets, sectors] = await Promise.all([done(store.getAllKeys()), done(store.getAll())]);
      const mine = await ownIt(name);
      return new Memory(offsets.map((offset, i) => [offset, sectors[i]]), mine ? db : null);
    } catch (error) {
      console.warn('Nothing will be saved:', error);
      return new Memory([], null);
    }
  }

  constructor(saved, db) {
    this.saved = saved;
    this.db = db;
  }

  async keep(changes) {
    if (!this.db || !changes.length) return;
    const store = this.db.transaction(STORE, 'readwrite').objectStore(STORE);
    await Promise.all(changes.map(([offset, bytes]) => done(store.put(bytes, offset))));
  }

  /** Forgets everything, and keeps nothing until the page is loaded again. */
  async clear() {
    const { db } = this;
    this.db = null;
    if (db) await done(db.transaction(STORE, 'readwrite').objectStore(STORE).clear());
  }
}

/** Two open tabs would mix up each other's memory, so only the first one saves. */
function ownIt(name) {
  return new Promise((resolve) => {
    navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      return lock && new Promise(() => {}); // held until the tab closes
    });
  });
}
