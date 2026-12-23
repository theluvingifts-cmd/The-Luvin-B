import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO_CANCEL_AFTER_MS, canAutoCancel } from '../utils/autoCancel';

const now = 1_800_000_000_000;
const order = (extra: object) => ({ status: 'Chờ thanh toán', createdAt: now - AUTO_CANCEL_AFTER_MS, ...extra }) as any;

test('đủ 48h, chưa có bill: tự huỷ như cũ', () => assert.equal(canAutoCancel(order({}), now), true));
test('chưa đủ 48h: giữ', () => assert.equal(canAutoCancel(order({ createdAt: now - AUTO_CANCEL_AFTER_MS + 1 }), now), false));
test('đã gửi bill: giữ', () => assert.equal(canAutoCancel(order({ paymentProofUrl: 'https://x/bill.jpg' }), now), false));
test('đã ghi nhận tiền: giữ', () => assert.equal(canAutoCancel(order({ amountPaid: 100000 }), now), false));
test('trạng thái khác: giữ', () => assert.equal(canAutoCancel(order({ status: 'Đã xác nhận' }), now), false));
