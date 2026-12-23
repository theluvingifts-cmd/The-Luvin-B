import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { translations } from '../src/translations/index';

const root = path.resolve(import.meta.dirname, '..');
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []);
const files = [path.join(root, 'App.tsx'), ...walk(path.join(root, 'pages')), ...walk(path.join(root, 'components'))];
const keys = new Set(files.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([a-z_]+(?:\.\w+)+)'/g)].map(m => m[1])));

for (const lang of ['vi', 'en']) {
    test(`mọi câu chữ dùng trên web đều có bản ${lang}`, () => {
        assert.ok(keys.size > 100);
        const missing = [...keys].filter(k => typeof k.split('.').reduce((o: any, part) => o?.[part], translations[lang]) !== 'string');
        assert.deepEqual(missing, []);
    });
}
