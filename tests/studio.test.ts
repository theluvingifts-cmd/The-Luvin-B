import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_LIMIT, mapCurrentDesign, moveHistory, pushHistory, startHistory } from '../utils/history';
import { getPartColors } from '../utils/partColors';
import { buildStudioMessage } from '../utils/studioMessage';

test('hoàn tác, làm lại và rẽ nhánh', () => {
    let h = pushHistory(pushHistory(startHistory('a'), 'b'), 'c');
    h = moveHistory(moveHistory(h, -1), -1);
    assert.equal(h.items[h.index], 'a');
    assert.equal(moveHistory(h, -1), h);
    h = pushHistory(moveHistory(h, 1), 'd');
    assert.deepEqual(h, { items: ['a', 'b', 'd'], index: 2 });
    assert.equal(pushHistory(h, 'd'), h);
});

test('gắn mã mẫu đã lưu chỉ vào các bước của thiết kế đang mở', () => {
    const mark = (item: string) => `${item}*`;
    assert.deepEqual(mapCurrentDesign({ items: ['a', 'trắng', 'b', 'c', 'trắng', 'd'], index: 3 }, 'trắng', mark).items, ['a', 'trắng', 'b*', 'c*', 'trắng', 'd']);
    assert.deepEqual(mapCurrentDesign({ items: ['a', 'trắng'], index: 1 }, 'trắng', mark).items, ['a', 'trắng']);
});

test('lịch sử có giới hạn và vị trí luôn đúng', () => {
    let h = startHistory('0');
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) h = pushHistory(h, String(i));
    assert.equal(h.items.length, HISTORY_LIMIT);
    assert.equal(h.items[h.index], String(HISTORY_LIMIT + 5));
});

test('áo trơn có bảng màu mặc định, áo in thì không', () => {
    const part = (extra: object) => ({ id: 'x', type: 'shirt', price: 0, imageUrl: '', name: 'Áo in', ...extra }) as any;
    assert.ok(getPartColors(part({ name: 'Áo trơn' })).length > 1);
    assert.equal(getPartColors(part({})).length, 0);
    assert.equal(getPartColors(part({ colors: [{ name: 'Đỏ' }] })).length, 1);
    assert.deepEqual(getPartColors(undefined), []);
});

test('tin nhắn Zalo ngắn gọn: mẫu, giá, ảnh', () => {
    const text = buildStudioMessage({ intro: 'Mẫu: ', name: 'A', totalLabel: 'Tạm tính:', total: 290000, imageLine: 'Ảnh: u' });
    assert.match(text, /^Mẫu: A\nTạm tính: 290\.000\s₫\nẢnh: u$/);
});
