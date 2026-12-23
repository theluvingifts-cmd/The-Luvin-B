import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

// Chạy đúng services/orderService.ts với Firebase giả ghi lại mọi lần gọi.
const root = path.resolve(import.meta.dirname, '..');
const dir = mkdtempSync(path.join(tmpdir(), 'luvin-'));
const names = (list: string, body: string) => list.split(' ').map(n => `export const ${n} = ${body.replaceAll('NAME', n)};`).join('\n');

const load = async (env: Record<string, string>, label: string) => {
    const outfile = path.join(dir, `${label}.mjs`);
    await build({
        stdin: { contents: `export { createOrder, createPublicOrder } from './services/orderService'; export { PURCHASING_ENABLED } from './config/purchasing'; export { calls } from 'firebase/firestore';`, resolveDir: root, loader: 'ts' },
        bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', define: { 'import.meta.env': JSON.stringify(env) },
        plugins: [{
            name: 'fakes',
            setup(b) {
                b.onResolve({ filter: /^firebase\/firestore$|config\/firebase$|^\.\/(upload|product|template|config|pancake|email|telegram|audit)Service$/ }, a => ({ path: a.path, namespace: 'stub' }));
                b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({
                    contents: a.path === 'firebase/firestore'
                        ? `export const calls = [];\n${names('collection doc increment query orderBy where limit', '(...a) => a')}\n${names('setDoc updateDoc deleteDoc getDoc getDocs getDocFromCache getCountFromServer runTransaction', 'async () => { calls.push("NAME"); return { exists: () => false }; }')}`
                        : a.path.endsWith('config/firebase') ? 'export const db = {}, auth = {}, storage = {};'
                        : names('uploadFile adjustStock incrementTemplatePurchaseCount pushOrderToPancake sendOrderEmail sendThankYouEmail sendOrderTelegram sendErrorTelegram createAuditLog getStoreConfig', 'async () => null'),
                }));
            },
        }],
    });
    return import(pathToFileURL(outfile).href);
};
const order = { id: '#TL1', items: [], customer: {}, totalPrice: 1 } as any;

test('mặc định tắt; chỉ đúng chữ "true" mới bật', async () => {
    assert.equal((await load({}, 'none')).PURCHASING_ENABLED, false);
    for (const [i, v] of ['', 'false', '1', 'TRUE'].entries()) {
        assert.equal((await load({ VITE_PURCHASING_ENABLED: v }, `v${i}`)).PURCHASING_ENABLED, false, v);
    }
    assert.equal((await load({ VITE_PURCHASING_ENABLED: 'true' }, 'on')).PURCHASING_ENABLED, true);
});

test('đang tắt: khách không tạo được đơn, không có lần gọi database nào', async () => {
    const m = await load({}, 'off-public');
    const res = await m.createPublicOrder(order);
    assert.equal(res.success, false);
    assert.deepEqual(m.calls, []);
});

test('đang tắt: admin vẫn tạo được đơn', async () => {
    const m = await load({}, 'off-admin');
    assert.equal((await m.createOrder(order)).success, true);
    assert.ok(m.calls.includes('setDoc'));
});

test('đang bật: khách tạo được đơn như cũ', async () => {
    const m = await load({ VITE_PURCHASING_ENABLED: 'true' }, 'on-public');
    assert.equal((await m.createPublicOrder(order)).success, true);
});
