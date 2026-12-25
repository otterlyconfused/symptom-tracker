// Everything the person records, kept only on this device in IndexedDB.
//
// entries:    { id, type: 'symptom', symptomId, name, category, rating (1-10), pain (true or false), note,
//               related: [{ symptomId, name }] (other symptoms the person linked to it; may be missing),
//               date: 'YYYY-MM-DD', time: 'HH:MM', utcOffset (minutes), createdAt, updatedAt }
// categories: { id, name, createdAt, updatedAt }
// symptoms:   { id, name, categoryId, pain (true, false, or missing until chosen), createdAt, updatedAt }
//
// The ratings are explained in ratings.js.
// category and categoryId are null for a symptom without a category.
// The app comes with no categories or symptoms. The person adds them all.
// date and time are the local clock at the entry, so travel never moves an entry
// to another day. Entries keep their own copy of the names, so they still make
// sense if a symptom is later removed from the list.
//
// Any change to the stores needs a new VERSION and a step in upgrade() that
// keeps existing data.
const NAME = 'symptom-tracker';
const VERSION = 1;
export const STORES = ['entries', 'categories', 'symptoms'];

let opening;

function open() {
  opening ??= new Promise((resolve, reject) => {
    navigator.storage?.persist?.().catch(() => {});
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = (event) => upgrade(request.result, event.oldVersion);
    request.onsuccess = () => {
      const db = request.result;
      // Let a newer version of the app upgrade, and reopen after iOS closes it.
      db.onversionchange = () => { db.close(); opening = undefined; };
      db.onclose = () => { opening = undefined; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

function upgrade(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore('entries', { keyPath: 'id' }).createIndex('when', ['date', 'time']);
    db.createObjectStore('categories', { keyPath: 'id' });
    db.createObjectStore('symptoms', { keyPath: 'id' });
  }
}

// Runs work in one transaction, and resolves only once it is safely stored.
async function transact(stores, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, mode, { durability: 'strict' });
    let result;
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error('Not saved'));
    work(transaction, (value) => { result = value; });
  });
}

export function getAll(store) {
  return transact([store], 'readonly', (transaction, done) => {
    const request = transaction.objectStore(store).getAll();
    request.onsuccess = () => done(request.result);
  });
}

export function save(store, record) {
  const now = new Date().toISOString();
  const saved = { id: crypto.randomUUID(), createdAt: now, ...record, updatedAt: now };
  return transact([store], 'readwrite', (transaction, done) => {
    transaction.objectStore(store).put(saved);
    done(saved);
  });
}

// Changes a symptom, along with the name and category copied into its entries,
// and its name in entries that are linked to it.
export function updateSymptom(symptom, entryChanges) {
  const updatedAt = new Date().toISOString();
  return transact(['symptoms', 'entries'], 'readwrite', (transaction) => {
    transaction.objectStore('symptoms').put({ ...symptom, updatedAt });
    transaction.objectStore('entries').openCursor().onsuccess = (event) => {
      const cursor = event.target.result;
      if (!cursor) return;
      const entry = cursor.value;
      const isOwn = entry.symptomId === symptom.id;
      const isLinked = entry.related?.some(({ symptomId }) => symptomId === symptom.id);
      if (isOwn || isLinked) {
        const changed = { ...entry, ...(isOwn ? entryChanges : {}), updatedAt };
        if (isLinked) {
          changed.related = entry.related.map((item) => (item.symptomId === symptom.id ? { ...item, name: symptom.name } : item));
        }
        cursor.update(changed);
      }
      cursor.continue();
    };
  });
}

export function remove(store, id) {
  return transact([store], 'readwrite', (transaction) => {
    transaction.objectStore(store).delete(id);
  });
}

export function recentEntries(limit) {
  return transact(['entries'], 'readonly', (transaction, done) => {
    const found = [];
    done(found);
    transaction.objectStore('entries').index('when').openCursor(null, 'prev').onsuccess = (event) => {
      const cursor = event.target.result;
      if (!cursor) return;
      found.push(cursor.value);
      if (found.length < limit) cursor.continue();
    };
  });
}

// Adds records from a backup. Nothing is deleted, and where a record is already
// here, the most recently changed copy wins. All or nothing.
export function merge(data) {
  return transact(STORES, 'readwrite', (transaction, done) => {
    const counts = { entries: 0, other: 0 };
    done(counts);
    for (const name of STORES) {
      const store = transaction.objectStore(name);
      for (const record of data[name]) {
        const request = store.get(record.id);
        request.onsuccess = () => {
          const current = request.result;
          if (current && current.updatedAt >= record.updatedAt) return;
          store.put(record);
          counts[name === 'entries' ? 'entries' : 'other'] += 1;
        };
      }
    }
  });
}
