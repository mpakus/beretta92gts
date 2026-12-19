import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const views = [...html.matchAll(/data-view="(\w+)"/g)].map(([,view])=>view);
assert.deepEqual(views, ['iso', 'left', 'right', 'top', 'bottom', 'front', 'back']);
const languages = ['en', 'ru', 'uk', 'es', 'th', 'zh-Hans'];
const parts = runInNewContext(read('catalog.js') + '\ncatalog');
const catalogIds = Object.keys(parts).sort();
const locales = {};
assert.equal(catalogIds.length, 51);
for (const code of languages) {
  assert.ok(html.includes('value="' + code + '"'));
  assert.ok(html.includes('src="./locales/' + code + '.js"'));
  runInNewContext(read('locales/' + code + '.js'), { locales });
  const strings = locales[code];
  assert.deepEqual(Object.keys(strings).sort(), Object.keys(locales.en).sort());
  assert.deepEqual(Object.keys(strings.entries).sort(), catalogIds);
  for (const [, key] of html.matchAll(/data-(?:label|i)="([^"]+)"/g)) {
    assert.ok(strings[key]?.trim(), code + ': ' + key);
  }
  for (const id of catalogIds) {
    for (const field of ['n', 'w', 'h']) {
      assert.ok(strings.entries[id][field]?.trim(), [code, id, field].join(' / '));
    }
  }
  assert.equal(strings.groups.length, 8);
  assert.equal(strings.stages.length, 9);
  for (const key of ['da', 'sa', ...Array.from({ length: 8 }, (_, i) => 'p' + (i + 1))]) {
    assert.ok(strings[key]?.trim());
  }
  if (!['ru', 'uk'].includes(code)) assert.doesNotMatch(JSON.stringify(strings), /\p{Script=Cyrillic}/u);
}
const assets = [...html.matchAll(/(?:href|src)="\.\/(.*?)"/g)].map(m => m[1]);
for (const file of assets) assert.ok(read(file).length > 0, file);
const { modelData } = runInNewContext(read('parts.js') + '\nwindow', { window: {} });
const glb = Buffer.from(modelData, 'base64');
assert.equal(glb.subarray(0, 4).toString(), 'glTF');
assert.equal(glb.readUInt32LE(8), glb.length);
const scene = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
const names = new Set(scene.nodes.map(node => node.name));
for (const id of ['slide', 'frame', 'triggerGuard', 'gripL', 'gripR', 'barrel', 'trigger', 'hammer',
  'decockerL', 'decockerR', 'slideStop', 'takedownLever', 'magRelease', 'magBase']) assert.ok(names.has(id), id);
console.log('Verified all six locales, 51 entries per locale, nine phases and 14 named 3D assets.');
