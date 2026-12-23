import type { CollectionTemplate, FrameConfig } from '../types';

/** Vị trí concept đã lưu trong thiết kế; -1 nếu khách chưa chọn concept nào. */
export const findConceptIndex = (template?: CollectionTemplate | null, config?: FrameConfig | null): number =>
    config?.selectedConceptId
        ? (template?.concepts || []).findIndex(c => c.id === config.selectedConceptId)
        : -1;

/** Ảnh ghi vào giỏ/đơn: ảnh concept khách đã chọn, không có thì ảnh mẫu gốc. */
export const getOrderPreviewImage = (template?: CollectionTemplate | null, config?: FrameConfig | null): string | undefined =>
    template?.concepts?.[findConceptIndex(template, config)]?.imageUrl || template?.imageUrl;
