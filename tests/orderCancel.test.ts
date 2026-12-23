import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';

// Chạy đúng services/orderService.ts, chỉ thay Firebase và các dịch vụ gửi tin bằng bản giả.
const root = path.resolve(import.meta.dirname, '..');
const outfile = path.join(mkdtempSync(path.join(tmpdir(), 'luvin-')), 'order.mjs');
await build({
    stdin: { contents: `export * from './services/orderService'; export { store } from './tests/fakes/firestore';`, resolveDir: root, loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error',
    plugins: [{
        name: 'fakes',
        setup(b) {
            b.onResolve({ filter: /^firebase\/firestore$/ }, () => ({ path: path.join(root, 'tests/fakes/firestore.ts') }));
            b.onResolve({ filter: /config\/firebase$/ }, () => ({ path: 'config', namespace: 'stub' }));
            b.onResolve({ filter: /^\.\/(upload|product|template|config|pancake|email|telegram|audit)Service$/ }, () => ({ path: 'service', namespace: 'stub' }));
            b.onLoad({ filter: /.*/, namespace: 'stub' }, args => ({
                contents: args.path === 'config' ? 'export const db = {}, auth = {}, storage = {};'
                    : ['uploadFile', 'adjustStock', 'incrementTemplatePurchaseCount', 'pushOrderToPancake', 'sendOrderEmail', 'sendThankYouEmail', 'sendOrderTelegram', 'sendErrorTelegram', 'createAuditLog', 'getStoreConfig']
                        .map(n => `export const ${n} = async () => null;`).join('\n'),
            }));
        },
    }],
});
const { store, updateOrder, deleteOrder } = await import(pathToFileURL(outfile).href);

const ID = '#TL1', ACTIVE = 'Đã xác nhận', CANCELLED = 'Huỷ đơn';
const seed = (status = ACTIVE, counted: boolean | undefined = true) => {
    store.docs.clear(); store.versions.clear();
    Object.assign(store, { calls: 0, failAt: 0, jitter: () => 0 });
    store.docs.set('orders/#TL1', { id: ID, status, templateOrderCounted: counted, items: [
        { templateId: 't1', quantity: 2, characters: [{ id: 1, shirt: { id: 's1' } }], draggableItems: [{ type: 'charm', partId: 'https://x/sticker.png' }] },
    ] });
    const stock = counted === false ? 12 : 10;
    store.docs.set('templates/t1', { stock, orders: 5, realOrderCount: 5 });
    store.docs.set('lego_parts/s1', { stock, orders: 5, realOrderCount: 5 });
};
const state = () => {
    const o = store.docs.get('orders/#TL1');
    return `${o ? `${o.status}/${o.templateOrderCounted}` : 'đã xoá'} mẫu=${store.docs.get('templates/t1').stock} áo=${store.docs.get('lego_parts/s1').stock}`;
};
const HELD = `${ACTIVE}/true mẫu=10 áo=10`, RETURNED = `${CANCELLED}/false mẫu=12 áo=12`, DELETED = 'đã xoá mẫu=12 áo=12';
const log = console.error;
beforeEach(() => { console.error = () => {}; console.warn = () => {}; });
process.on('exit', () => { console.error = log; });

test('huỷ, khôi phục, huỷ lại, xoá: kho luôn khớp trạng thái', async () => {
    seed();
    assert.equal(await updateOrder(ID, { status: CANCELLED }), true); assert.equal(state(), RETURNED);
    assert.equal(await updateOrder(ID, { status: ACTIVE }), true); assert.equal(state(), HELD);
    assert.equal(await updateOrder(ID, { status: CANCELLED, templateOrderCounted: true }), true); assert.equal(state(), RETURNED);
    assert.equal(await updateOrder(ID, { status: 'Đã hủy' }), true); assert.equal(state(), 'Đã hủy/false mẫu=12 áo=12');
    assert.equal(await deleteOrder(ID), true); assert.equal(state(), DELETED);
});

test('sửa đơn không đổi trạng thái thì không đụng kho', async () => {
    seed();
    assert.equal(await updateOrder(ID, { paymentProofUrl: 'x' }), true);
    assert.equal(state(), HELD);
});

test('đơn rất cũ không có cờ thì không đụng kho', async () => {
    seed(CANCELLED); delete store.docs.get('orders/#TL1').templateOrderCounted;
    assert.equal(await updateOrder(ID, { status: ACTIVE }), true);
    assert.equal(state(), `${ACTIVE}/undefined mẫu=10 áo=10`);
});

for (const [name, start, run, before, after] of [
    ['huỷ', () => seed(), () => updateOrder(ID, { status: CANCELLED }), HELD, RETURNED],
    ['khôi phục', () => seed(CANCELLED, false), () => updateOrder(ID, { status: ACTIVE }), RETURNED, HELD],
    ['xoá', () => seed(), () => deleteOrder(ID), HELD, DELETED],
] as [string, () => void, () => Promise<boolean>, string, string][]) {
    test(`mất mạng ở từng bước khi ${name}: đổi hết hoặc không đổi gì, làm lại vẫn đúng`, async () => {
        start(); await run();
        const steps = store.calls;
        assert.ok(steps > 3);
        for (let failAt = 1; failAt <= steps; failAt++) {
            start(); store.failAt = failAt;
            const ok = await run();
            assert.equal(state(), ok ? after : before, `mất mạng ở bước ${failAt}`);
            store.failAt = 0;
            await run();
            assert.equal(state(), after, `làm lại sau khi mất mạng ở bước ${failAt}`);
        }
    });
}

test('hai người thao tác cùng lúc, 300 thứ tự xen kẽ mỗi cặp: kho luôn khớp trạng thái', async () => {
    const cancel = () => updateOrder(ID, { status: CANCELLED });
    const ship = () => updateOrder(ID, { status: 'Đang đóng hàng' });
    const remove = () => deleteOrder(ID);
    const valid = [RETURNED, DELETED, 'Đang đóng hàng/true mẫu=10 áo=10'];
    for (const [a, b] of [[cancel, cancel], [cancel, ship], [ship, cancel], [cancel, remove], [remove, remove]]) {
        for (let n = 1; n <= 300; n++) {
            seed();
            let x = n; store.jitter = () => (x = (x * 48271) % 2147483647) % 12;
            await Promise.all([a(), b()]);
            assert.ok(valid.includes(state()), state());
        }
    }
});

// Đơn gốc giữ mẫu t1 x2, áo s1 x2. Đơn mới: mẫu t1 x1, áo s2 x1.
const NEW_ITEMS = () => [{ templateId: 't1', quantity: 1, characters: [{ id: 1, shirt: { id: 's2' } }] }] as any;
const seedTwoShirts = (status?: string, counted?: boolean) => {
    seed(status, counted);
    store.docs.set('lego_parts/s2', { stock: 10, orders: 0, realOrderCount: 0 });
};
const shirts = () => `${state()} áo2=${store.docs.get('lego_parts/s2').stock}`;

test('đổi món cùng lúc huỷ: hoàn đúng món đã trừ, không hoàn món mới chưa từng trừ', async () => {
    seedTwoShirts();
    assert.equal(await updateOrder(ID, { items: NEW_ITEMS(), status: CANCELLED }), true);
    assert.equal(shirts(), `${RETURNED} áo2=10`);
});

test('đổi món rồi huỷ: kho về đúng như trước khi có đơn', async () => {
    seedTwoShirts();
    await updateOrder(ID, { items: NEW_ITEMS() });
    assert.equal(shirts(), `${ACTIVE}/true mẫu=11 áo=12 áo2=9`);
    await updateOrder(ID, { status: CANCELLED });
    assert.equal(shirts(), `${RETURNED} áo2=10`);
});

test('đổi món cùng lúc khôi phục: trừ theo món mới; đổi món khi đang huỷ: không đụng kho', async () => {
    seedTwoShirts(CANCELLED, false);
    await updateOrder(ID, { items: NEW_ITEMS(), status: CANCELLED });
    assert.equal(shirts(), `${RETURNED} áo2=10`);
    await updateOrder(ID, { items: NEW_ITEMS(), status: ACTIVE });
    assert.equal(shirts(), `${ACTIVE}/true mẫu=11 áo=12 áo2=9`);
});

test('mất mạng ở từng bước khi vừa đổi món vừa huỷ', async () => {
    seedTwoShirts(); await updateOrder(ID, { items: NEW_ITEMS(), status: CANCELLED });
    const steps = store.calls;
    for (let failAt = 1; failAt <= steps; failAt++) {
        seedTwoShirts(); store.failAt = failAt;
        const ok = await updateOrder(ID, { items: NEW_ITEMS(), status: CANCELLED });
        assert.equal(shirts(), `${ok ? RETURNED : HELD} áo2=10`, `mất mạng ở bước ${failAt}`);
    }
});

test('một người đổi món, một người huỷ hoặc xoá, 300 thứ tự xen kẽ: kho khớp món đơn đang giữ', async () => {
    const edit = (status?: string) => () => updateOrder(ID, { items: NEW_ITEMS(), ...(status ? { status } : {}) });
    for (const a of [edit(), edit(ACTIVE), edit(CANCELLED)]) {
        for (const b of [() => updateOrder(ID, { status: CANCELLED }), () => deleteOrder(ID)]) {
            for (let n = 1; n <= 300; n++) {
                seedTwoShirts();
                let x = n; store.jitter = () => (x = (x * 48271) % 2147483647) % 12;
                await Promise.all([a(), b()]);
                const o = store.docs.get('orders/#TL1');
                assert.equal(shirts(), o?.templateOrderCounted ? `${ACTIVE}/true mẫu=11 áo=12 áo2=9` : `${o ? RETURNED : DELETED} áo2=10`);
            }
        }
    }
});
