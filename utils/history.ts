/** Lịch sử hoàn tác của studio: danh sách bản lưu và vị trí hiện tại. */
export interface DesignHistory { items: string[]; index: number }

export const HISTORY_LIMIT = 30;

export const startHistory = (item: string): DesignHistory => ({ items: [item], index: 0 });

/** Thêm bản mới, bỏ các bản "làm lại" phía sau. Trùng bản hiện tại thì giữ nguyên. */
export const pushHistory = (h: DesignHistory, item: string): DesignHistory => {
    if (h.items[h.index] === item) return h;
    const items = [...h.items.slice(0, h.index + 1), item].slice(-HISTORY_LIMIT);
    return { items, index: items.length - 1 };
};

export const moveHistory = (h: DesignHistory, step: -1 | 1): DesignHistory => {
    const index = h.index + step;
    return index < 0 || index >= h.items.length ? h : { ...h, index };
};
