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

/**
 * Chuyển bản nháp hỏng sang khoá lưu riêng, không bao giờ đè lên bản đã cất trước đó.
 * Trả về false nếu không cất được; khi đó bản gốc vẫn nằm ở khoá cũ.
 */
export const archiveDamagedDraft = (storage: Storage, key: string): boolean => {
    const raw = storage.getItem(key);
    if (raw === null) return true;
    let target = `${key}_damaged`;
    for (let n = 2; storage.getItem(target) !== null && storage.getItem(target) !== raw; n++) target = `${key}_damaged_${n}`;
    // Xoá trước để không cần gấp đôi dung lượng; lỗi thì trả lại chỗ cũ
    storage.removeItem(key);
    try {
        storage.setItem(target, raw);
        return true;
    } catch (e) {
        storage.setItem(key, raw);
        return false;
    }
};
