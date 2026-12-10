// Browser files live in IndexedDB. The application record stores a reference.
const databaseName = 'career-book-replies';
const storeName = 'files';

async function transaction(mode, operation) {
  const indexedDB = globalThis.indexedDB;
  if (!indexedDB) throw new Error('This browser cannot store reply attachments.');
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open reply storage.'));
    request.onblocked = () => {
      request.onsuccess = () => request.result.close();
      reject(new Error('Close other Career Book tabs and try attaching again.'));
    };
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, mode);
      const request = operation(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || new Error('Could not save the attachment. Check available storage.'));
    });
  } finally {
    database.close();
  }
}

export async function saveReplyFile(file) {
  if (!file?.name || !file.size) throw new Error('Choose a file with content.');
  const id = globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  await transaction('readwrite', store => store.add(file, id));
  return { id, name: file.name, size: file.size };
}

export const removeReplyFile = id => transaction('readwrite', store => store.delete(id));

export async function downloadReplyFile(attachment) {
  const file = await transaction('readonly', store => store.get(attachment.id));
  if (!file) throw new Error('This attachment is unavailable in this browser. Attach the file again if you still have it.');
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.name;
  try {
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function chooseReplyFile(onChoose) {
  const input = document.createElement('input');
  input.type = 'file';
  input.style.display = 'none';
  input.onchange = () => {
    const file = input.files?.[0];
    input.remove();
    if (file) onChoose(file);
  };
  input.oncancel = () => input.remove();
  document.body.appendChild(input);
  try { input.click(); } catch (error) {
    input.remove();
    throw error;
  }
}
