import type { FrameConfig } from '../types';

/** Bản web cũ ghi chuỗi này đè lên áo/màu/nhân vật khi lưu; phần bị đè không khôi phục được. */
export const isDamagedDesign = (value: unknown): boolean => {
    if (value === '[Circular]') return true;
    if (Array.isArray(value)) return value.some(isDamagedDesign);
    if (value && typeof value === 'object') return Object.values(value).some(isDamagedDesign);
    return false;
};

/** Các món còn nguyên, dùng để tính tiền và đặt hàng. Món hỏng vẫn nằm trong giỏ. */
export const usableItems = (items: FrameConfig[]): FrameConfig[] => items.filter(item => !isDamagedDesign(item));
