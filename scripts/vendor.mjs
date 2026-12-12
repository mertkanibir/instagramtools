import { copyFile, mkdir } from 'node:fs/promises';
const target = new URL('../dist/vendor/', import.meta.url);
await mkdir(target, { recursive: true });
for (const [from, to] of [['dist/jszip.min.js', 'jszip.min.js'], ['LICENSE.markdown', 'JSZIP-LICENSE.md']]) {
  await copyFile(new URL('../node_modules/jszip/' + from, import.meta.url), new URL(to, target));
}
console.log('Vendored JSZip 3.10.1 and its license.');
