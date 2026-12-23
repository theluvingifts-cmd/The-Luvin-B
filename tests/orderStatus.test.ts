import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCancelledStatus } from '../utils/orderStatus';

test('nhận mọi cách viết trạng thái huỷ, kể cả Unicode tổ hợp', () => {
    for (const s of ['Huỷ đơn', 'Hủy đơn', 'Đã huỷ', 'Đã hủy']) {
        assert.equal(isCancelledStatus(s), true, s);
        assert.equal(isCancelledStatus(s.normalize('NFD')), true, s);
    }
});

test('không nhận nhầm trạng thái khác', () => {
    for (const s of ['Chờ thanh toán', 'Đã xác nhận', 'Đã giao hàng', 'Xoá đơn', '', undefined, null]) {
        assert.equal(isCancelledStatus(s), false);
    }
});
