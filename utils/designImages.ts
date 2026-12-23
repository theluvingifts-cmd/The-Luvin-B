const SAVED_IMAGE = /^saved-image:([0-9a-f]{64})$/;

/** Đổi từng chuỗi trong thiết kế, giữ nguyên cấu trúc. */
export const mapStrings = <T,>(value: T, change: (text: string) => string): T => {
    if (typeof value === 'string') return change(value) as T;
    if (Array.isArray(value)) return value.map(item => mapStrings(item, change)) as T;
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapStrings(item, change)])) as T;
    return value;
};

const collect = (value: unknown, wanted: (text: string) => boolean) => {
    const found = new Set<string>();
    mapStrings(value, text => { if (wanted(text)) found.add(text); return text; });
    return [...found];
};

export const inlineImages = (config: unknown) => collect(config, text => text.startsWith('data:'));
export const savedImageIds = (config: unknown) => collect(config, text => SAVED_IMAGE.test(text)).map(text => text.slice('saved-image:'.length));
export const savedImageRef = (id: string) => `saved-image:${id}`;

const MAX_LENGTH = 1.5 * 1024 * 1024; // độ dài chuỗi base64, khoảng 1.1MB ảnh
const READY = /^data:image\/(jpeg|png|webp);base64,/;

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('bad image'));
    image.src = src;
});

/** Thu nhỏ ảnh khách tải lên, giữ nền trong suốt. Ảnh đã đủ nhỏ thì trả lại nguyên vẹn. */
export const shrinkImage = async (dataUrl: string): Promise<string> => {
    if (READY.test(dataUrl) && dataUrl.length <= MAX_LENGTH) return dataUrl;
    const image = await load(dataUrl);
    const width = image.naturalWidth || 1200, height = image.naturalHeight || 1200;
    let result = '';
    for (let side = 1600; side >= 400; side = Math.round(side * 0.75)) {
        const scale = Math.min(1, side / Math.max(width, height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
        result = canvas.toDataURL('image/webp', 0.85); // máy không hỗ trợ WebP sẽ tự ra PNG, vẫn giữ nền trong
        if (result.length <= MAX_LENGTH) break;
    }
    return result;
};

export const blobToDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
});
