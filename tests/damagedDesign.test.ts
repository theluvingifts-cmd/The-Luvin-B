import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDamagedDesign, usableItems } from '../utils/damagedDesign';

const good = { characters: [{ id: 1, shirt: { id: 's1' } }], texts: [] } as any;
const lostShirt = { characters: [{ id: 1 }, { id: 2, shirt: '[Circular]' }] } as any;
const lostAll = { characters: '[Circular]', background: '[Circular]' } as any;

test('nhận ra dữ liệu hỏng ở mọi tầng', () => {
    assert.equal(isDamagedDesign(good), false);
    assert.equal(isDamagedDesign(lostShirt), true);
    assert.equal(isDamagedDesign(lostAll), true);
    assert.equal(isDamagedDesign('[Circular]'), true);
});

test('chỉ món còn nguyên được đặt hàng, giỏ gốc không bị sửa', () => {
    const cart = [good, lostShirt, lostAll];
    assert.deepEqual(usableItems(cart), [good]);
    assert.equal(cart.length, 3);
});
