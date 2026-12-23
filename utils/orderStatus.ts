/** Trạng thái huỷ chuẩn khi ghi. Đơn cũ có thể mang các cách viết khác. */
export const CANCELLED_STATUS = 'Huỷ đơn';

const CANCELLED_VARIANTS = ['Huỷ đơn', 'Hủy đơn', 'Đã huỷ', 'Đã hủy'];

export const isCancelledStatus = (status?: string | null): boolean =>
    !!status && CANCELLED_VARIANTS.includes(status.normalize('NFC').trim());
