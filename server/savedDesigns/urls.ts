import { ApiError } from './types.js';

const OWN_HOST = 'firebasestorage.googleapis.com';
const IMAGE_REF = /^saved-image:([0-9a-f]{64})$/;
const PUBLIC_STORAGE = /(firebasestorage\.googleapis\.com|storage\.googleapis\.com|\.firebasestorage\.app|\.appspot\.com)/i;

/** Ký tự trình duyệt bỏ qua khi đọc địa chỉ, có thể dùng để giấu link. */
const compact = (value: string) => value.replace(/[\u0000-\u0020\u007f-\u00a0\u200b-\u200f\u2028-\u202e\ufeff]/g, '');

/** Chuỗi có thể khiến trình duyệt tải thứ gì đó nếu lọt vào ảnh hoặc CSS. */
export const isUrlLike = (value: string) => {
    const text = compact(value);
    return /\/\/|\\|url\(|image-set\(/i.test(text) || /^(https?|ftp|wss?|file|filesystem|data|blob|javascript|vbscript):/i.test(text) || (text.startsWith('/') && !/^\/(src\/)?assets\/[\w./-]+$/.test(text));
};

/** Đường dẫn và mã tải của một link Firebase thuộc đúng kho ảnh của shop; không phải thì trả về null. */
export const parsePublicUpload = (value: string, bucket: string): { path: string; token: string } | null => {
    let url: URL;
    try { url = new URL(value); } catch { return null; }
    if (url.protocol !== 'https:' || url.host !== OWN_HOST || url.username || url.password) return null;
    const match = /^\/v0\/b\/([^/]+)\/o\/([^/]+)$/.exec(url.pathname);
    if (!match) return null;
    let path: string;
    try { path = decodeURIComponent(match[2]); } catch { return null; }
    if (decodeURIComponent(match[1]) !== bucket || !path.startsWith('uploads/') || path.split('/').some(part => part === '' || part === '.' || part === '..')) return null;
    return { path, token: url.searchParams.get('token') || '' };
};

export interface ConfigStrings {
    imageIds: string[];
    /** Địa chỉ phải có trong danh mục; không có thì là ảnh riêng hoặc trang ngoài. */
    urls: string[];
}

/**
 * Rà mọi chuỗi trong thiết kế. Chữ khách tự gõ được phép nhắc tới link (ví dụ link bài hát) vì chỉ hiện ra dạng chữ,
 * trừ link kho ảnh của shop và các ô nhập dạng ảnh.
 */
export const scanConfig = (config: Record<string, unknown>): ConfigStrings => {
    const invalid = (code: string, message: string) => new ApiError(400, code, message);
    const imageIds = new Set<string>();
    const urls = new Set<string>();
    const fields = Array.isArray(config.formFields) ? config.formFields as { id?: unknown; type?: unknown }[] : [];
    const textFields = new Set(fields.filter(field => field && field.type !== 'image').map(field => String(field.id)));

    const isFreeText = (path: string[]) => (path.length === 3 && path[0] === 'texts' && path[2] === 'content')
        || (path.length === 2 && path[0] === 'customFormData' && (textFields.has(path[1]) || path[1] === 'order_note'));

    const walk = (value: unknown, path: string[]) => {
        if (path.length > 12) throw invalid('bad_config', 'Thiết kế không hợp lệ.');
        if (typeof value === 'string') {
            const ref = IMAGE_REF.exec(value);
            if (ref) { imageIds.add(ref[1]); return; }
            if (value === '[Circular]') throw invalid('damaged_config', 'Thiết kế bị thiếu dữ liệu, chưa lưu được.');
            if (isFreeText(path)) {
                const text = compact(value);
                if (/^data:image\//i.test(text)) throw invalid('inline_image', 'Có ảnh chưa tải lên xong.');
                if (PUBLIC_STORAGE.test(text)) throw invalid('link_in_text', 'Phần chữ đang có link ảnh. Bạn xoá link đó rồi lưu lại nhé.');
                return;
            }
            if (/^(data|blob|javascript):/i.test(compact(value))) throw invalid('inline_image', 'Có ảnh chưa tải lên xong.');
            if (isUrlLike(value)) urls.add(value);
        } else if (Array.isArray(value)) value.forEach((item, index) => walk(item, [...path, String(index)]));
        else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) {
            if (isUrlLike(key)) throw invalid('bad_config', 'Thiết kế không hợp lệ.');
            walk(item, [...path, key]);
        }
    };
    walk(config, []);
    return { imageIds: [...imageIds], urls: [...urls] };
};
