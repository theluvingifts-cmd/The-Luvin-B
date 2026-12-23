import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveDamagedDraft, isDamagedDesign, usableItems } from '../utils/damagedDesign';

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

const fakeStorage = (data: Record<string, string>, blocked = (_key: string) => false) => ({
    data,
    getItem: (k: string) => data[k] ?? null,
    removeItem: (k: string) => { delete data[k]; },
    setItem: (k: string, v: string) => { if (blocked(k)) throw new Error('QuotaExceededError'); data[k] = v; },
}) as any;

test('bản nháp hỏng sau không ghi đè bản đã cất trước', () => {
    const s = fakeStorage({ d: 'mới', d_damaged: 'cũ 1', d_damaged_2: 'cũ 2' });
    assert.equal(archiveDamagedDraft(s, 'd'), true);
    assert.deepEqual(s.data, { d_damaged: 'cũ 1', d_damaged_2: 'cũ 2', d_damaged_3: 'mới' });
});

test('bản giống hệt không cất hai lần', () => {
    const s = fakeStorage({ d: 'x', d_damaged: 'x' });
    archiveDamagedDraft(s, 'd');
    assert.deepEqual(s.data, { d_damaged: 'x' });
});

test('hết dung lượng: báo thất bại, bản gốc còn nguyên', () => {
    const s = fakeStorage({ d: 'x' }, k => k !== 'd');
    assert.equal(archiveDamagedDraft(s, 'd'), false);
    assert.deepEqual(s.data, { d: 'x' });
});
