import type { Order } from '../types';

export const AUTO_CANCEL_AFTER_MS = 48 * 60 * 60 * 1000;

/** Chỉ tự huỷ đơn quá 48h chưa có dấu hiệu thanh toán nào. */
export const canAutoCancel = (order: Order, now: number): boolean =>
    order.status === 'Chờ thanh toán' &&
    !!order.createdAt && now - order.createdAt >= AUTO_CANCEL_AFTER_MS &&
    !order.paymentProofUrl &&
    !(Number(order.amountPaid) > 0);
