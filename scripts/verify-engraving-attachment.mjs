import assert from 'node:assert/strict';
import { fileToAttachment, MAX_ATTACHMENT_BYTES } from '../app/lib/engravingAttachment.mjs';
assert.equal(await fileToAttachment(null), null);
await assert.rejects(fileToAttachment({ type: 'image/png', size: MAX_ATTACHMENT_BYTES + 1 }), /2MB/);
await assert.rejects(fileToAttachment({ type: 'application/pdf', size: 4 }), /PNG/);
globalThis.FileReader = class {
  readAsDataURL() { this.result = 'data:image/png;base64,dGVzdA=='; this.onload(); }
};
assert.equal((await fileToAttachment({ name: 'test.png', type: 'image/png', size: 4 })).dataUrl, 'data:image/png;base64,dGVzdA==');
globalThis.FileReader = class { readAsDataURL() { this.onerror(); } };
await assert.rejects(fileToAttachment({ type: 'image/png', size: 4 }));
globalThis.FileReader = class { readAsDataURL() { this.result = null; this.onload(); } };
await assert.rejects(fileToAttachment({ type: 'image/png', size: 4 }));
console.log('PASS: empty, oversized, complete attachment, read failure and invalid result.');
