import test from 'node:test';
import assert from 'node:assert/strict';
import { saveReplyFile, removeReplyFile, downloadReplyFile } from '../data/replyFiles.js';

// Emulate the completion events, and make each database open use a fresh connection.
function fakeIndexedDB() {
  const records = new Map();
  let created = false;
  let opens = 0;
  return { get opens() { return opens; }, open() {
    opens++;
    const connection = {
      createObjectStore() { created = true; },
      close() {},
      transaction() {
        const tx = {
          objectStore: () => ({
            add(file, id) { return finish(() => records.set(id, file)); },
            get(id) { return finish(() => records.get(id)); },
            delete(id) { return finish(() => records.delete(id)); },
          }),
        };
        function finish(action) {
          const request = {};
          queueMicrotask(() => { request.result = action(); tx.oncomplete(); });
          return request;
        }
        return tx;
      },
    };
    const request = { result: connection };
    queueMicrotask(() => {
      if (!created) request.onupgradeneeded();
      request.onsuccess();
    });
    return request;
  } };
}

test('reply files reopen by saved reference, keep their bytes, and can be removed', async () => {
  const fake = fakeIndexedDB();
  globalThis.indexedDB = fake;
  let clicked;
  globalThis.document = {
    createElement: () => ({ click() { clicked = { href:this.href, name:this.download }; }, remove() {} }),
    body: { appendChild() {} },
  };
  try {
    const file = new File(['Interview invitation'], 'reply.txt', { type:'text/plain' });
    const attachment = await saveReplyFile(file);
    assert.equal(attachment.name, file.name);
    await downloadReplyFile(JSON.parse(JSON.stringify(attachment)));
    assert.equal(fake.opens, 2);
    assert.equal(clicked.name, file.name);
    assert.equal(await (await fetch(clicked.href)).text(), 'Interview invitation');
    await removeReplyFile(attachment.id);
    await assert.rejects(downloadReplyFile(attachment), /unavailable/);
  } finally {
    delete globalThis.indexedDB;
    delete globalThis.document;
  }
});
