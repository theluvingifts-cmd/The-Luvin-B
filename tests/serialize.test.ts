import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanForFirestore, safeClone, safeJsonStringify } from '../utils/helpers';

const shirt = { id: 's1', name: 'Áo đỏ', price: 10000 };
const color = { name: 'Đỏ', hex: '#f00' };
const char = { id: 1, shirt, selectedShirtColor: color };
const design = { characters: [char, { ...char, id: 2 }], texts: [] as any[] };

for (const [name, run] of [
    ['safeJsonStringify', (o: any) => JSON.parse(safeJsonStringify(o))],
    ['cleanForFirestore', cleanForFirestore],
    ['safeClone', safeClone],
] as [string, (o: any) => any][]) {
    test(`${name}: giữ nguyên object dùng chung giữa 2 nhân vật`, () => {
        assert.deepEqual(run(design), design);
    });

    test(`${name}: giỏ có 2 dòng dùng chung một thiết kế`, () => {
        const cart = [{ ...design, quantity: 1 }, { ...design, quantity: 1 }];
        assert.deepEqual(run(cart), cart);
    });

    test(`${name}: vòng lặp thật vẫn bị chặn`, () => {
        const a: any = { name: 'a' };
        a.child = { parent: a };
        const out = run(a);
        assert.equal(out.name, 'a');
        assert.notEqual(typeof out.child.parent, 'object');
    });
}

test('cleanForFirestore vẫn bỏ undefined', () => {
    assert.deepEqual(cleanForFirestore({ a: undefined, b: [undefined, 1] }), { b: [1] });
});
