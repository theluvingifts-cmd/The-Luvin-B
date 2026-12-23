const HTML_ENTITIES: Record<string, string> = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

export const escapeHtml = (value: unknown): string =>
    String(value ?? '').replace(/[&<>"']/g, ch => HTML_ENTITIES[ch]);

/** Bản sao đã escape mọi chuỗi bên trong; chỉ dùng để ghép HTML, không lưu lại. */
export const escapeHtmlDeep = <T>(value: T): T => {
    if (typeof value === 'string') return escapeHtml(value) as T;
    if (Array.isArray(value)) return value.map(escapeHtmlDeep) as T;
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, escapeHtmlDeep(v)])) as T;
    }
    return value;
};
