import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Giữ giao diện theo docs/quy-tac-giao-dien.md (mục 3 và 4)
const root = path.resolve(import.meta.dirname, '..');
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? (e.name === 'admin' ? [] : walk(path.join(dir, e.name))) : e.name.endsWith('.tsx') ? [path.join(dir, e.name)] : []);
const files = [path.join(root, 'App.tsx'), ...walk(path.join(root, 'pages')), ...walk(path.join(root, 'components'))]
    .filter(f => !/Admin|QuickSelection|FramePreview/.test(path.basename(f)));

const find = (pattern: RegExp) => files.flatMap(f => (fs.readFileSync(f, 'utf8').match(pattern) || []).map(m => `${path.basename(f)}: ${m}`));

test('chữ trang khách không nhỏ hơn 10px', () => {
    assert.ok(files.length > 20);
    assert.deepEqual(find(/text-\[[0-9]px\]/g), []);
});

test('góc bo chỉ dùng các cấp trong quy tắc', () => {
    assert.deepEqual(find(/rounded-\[(?!2\.5rem\])[^\]]+\]/g), []);
});
