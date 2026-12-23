import type { FindInCatalog } from './types.js';
import { isUrlLike } from './urls.js';

const KEEP_MS = 60 * 60 * 1000;
const REFRESH_ON_MISS_MS = 5 * 60 * 1000;

const collect = (value: unknown, found: Set<string>) => {
    if (typeof value === 'string') { if (isUrlLike(value)) found.add(value); }
    else if (Array.isArray(value)) value.forEach(item => collect(item, found));
    else if (value && typeof value === 'object') Object.values(value).forEach(item => collect(item, found));
};

/**
 * Ảnh danh mục và ảnh khách tải lên kiểu cũ nằm chung thư mục uploads/temp nên không thể phân biệt bằng đường dẫn.
 * Chỉ tin địa chỉ có thật trong dữ liệu danh mục mà nhân viên quản lý.
 */
export const createCatalog = (load: () => Promise<unknown[]>, clock: () => number = Date.now): FindInCatalog => {
    let known = new Set<string>();
    let loadedAt = -Infinity;
    let loading: Promise<void> | null = null;
    const refresh = () => loading ??= load().then(docs => {
        const found = new Set<string>();
        docs.forEach(doc => collect(doc, found));
        known = found;
        loadedAt = clock();
    }).finally(() => { loading = null; });

    return async values => {
        if (!values.length) return new Set();
        const age = clock() - loadedAt;
        // Có địa chỉ lạ thì đọc lại sớm hơn, phòng khi nhân viên vừa thêm mẫu; vẫn giới hạn để không bị lợi dụng đọc dồn dập
        if (age > KEEP_MS || (age > REFRESH_ON_MISS_MS && values.some(value => !known.has(value)))) await refresh();
        return new Set(values.filter(value => known.has(value)));
    };
};
