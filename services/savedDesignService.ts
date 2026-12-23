import type { FrameConfig } from '../types';
import { isDamagedDesign } from '../utils/damagedDesign';
import { blobToDataUrl, inlineImages, mapStrings, savedImageIds, savedImageRef, shrinkImage } from '../utils/designImages';

/** Mẫu khách lưu trên web để sửa tiếp hoặc nhờ tư vấn. Không phải đơn hàng. */
export interface StoredDesign {
    id: string;
    code: string;
    editor: 'popup' | 'studio';
    templateId: string;
    templateName: string;
    previewUrl: string;
    note: string;
    revision: number;
    createdAt: number;
    updatedAt: number;
    expiresAt: number;
    shared: boolean;
}

export const CONSULT_STATUSES = ['Cần tư vấn', 'Đang tư vấn', 'Đã chốt', 'Đã đóng'] as const;

export interface ConsultDesign extends StoredDesign {
    sharedAt: number;
    status: typeof CONSULT_STATUSES[number];
    staffNote: string;
    statusBy: string;
    statusAt?: number;
}

export class SavedDesignError extends Error {
    constructor(public code: string, message: string, public urls: string[] = []) { super(message); }
}

const request = async (params: Record<string, string>, { method = 'GET', body, token }: { method?: string; body?: object; token?: string } = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    let response: Response;
    try {
        response = await fetch(`/api/saved-designs?${new URLSearchParams(params)}`, {
            method,
            credentials: 'same-origin',
            headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: body && JSON.stringify(body),
            signal: controller.signal,
        });
    } catch {
        throw new SavedDesignError('network', 'Mạng đang chập chờn, bạn thử lại nhé.');
    } finally {
        clearTimeout(timer);
    }
    if (!response.ok) {
        const error = (await response.json().catch(() => null))?.error;
        throw new SavedDesignError(error?.code || 'server_error', error?.message || 'Máy chủ đang lỗi, bạn thử lại sau ít phút nhé.', error?.urls);
    }
    return response;
};

const json = async (...args: Parameters<typeof request>) => {
    const response = await request(...args);
    try {
        return await response.json();
    } catch {
        throw new SavedDesignError('server_error', 'Máy chủ đang lỗi, bạn thử lại sau ít phút nhé.');
    }
};

// Ảnh đã có trên máy chủ trong lần mở trang này, để lưu lại không phải tải lên nữa
const uploaded = new Map<string, string>();

// Mỗi tab nhớ bản nó đang sửa, nhờ vậy máy chủ biết khi hai tab cùng sửa một mẫu
const revisionKey = (id: string) => `saved_design_revision_${id}`;
const rememberRevision = (design: StoredDesign) => {
    try { sessionStorage.setItem(revisionKey(design.id), String(design.revision)); } catch { /* không nhớ được thì hỏi lại máy chủ */ }
};
const knownRevision = async (id: string): Promise<number> => {
    let stored: string | null = null;
    try { stored = sessionStorage.getItem(revisionKey(id)); } catch { /* như trên */ }
    return stored ? Number(stored) : (await json({ action: 'get', id })).design.revision;
};

export interface SaveInput {
    config: FrameConfig;
    editor: 'popup' | 'studio';
    templateId?: string;
    templateName: string;
    previewUrl?: string;
}

/** Lưu mẫu. Cùng requestId thì gửi lại bao nhiêu lần cũng chỉ ra một mẫu. */
export const saveDesign = async (input: SaveInput, requestId: string, asNew = false): Promise<StoredDesign> => {
    for (let attempt = 0; ; attempt++) {
        try {
            return await saveOnce(input, requestId, asNew);
        } catch (error) {
            if (!(error instanceof SavedDesignError) || attempt === 2) throw error;
            if (error.code === 'foreign_url' && error.urls.length) {
                // Ảnh cũ có link công khai: nhờ máy chủ chép thành ảnh riêng rồi lưu lại. Ảnh trang ngoài bị từ chối tại đây
                for (const url of error.urls) {
                    const { id } = await json({ action: 'image-import' }, { method: 'POST', body: { url } });
                    uploaded.set(url, savedImageRef(id));
                }
            } else if (error.code === 'missing_image') {
                uploaded.clear(); // ảnh đã bị dọn trên máy chủ: tải lại từ đầu
            } else throw error;
        }
    }
};

const saveOnce = async ({ config, ...meta }: SaveInput, requestId: string, asNew: boolean): Promise<StoredDesign> => {
    if (isDamagedDesign(config)) throw new SavedDesignError('damaged_config', 'Thiết kế này bị thiếu dữ liệu nên chưa lưu được. Bạn chọn lại mẫu giúp shop nhé.');
    await json({ action: 'session' }, { method: 'POST' });

    for (const image of inlineImages(config)) {
        if (uploaded.has(image)) continue;
        let small: string;
        try {
            small = await shrinkImage(image);
        } catch {
            throw new SavedDesignError('bad_image', 'Có ảnh không đọc được. Bạn đổi ảnh khác (JPG hoặc PNG) rồi lưu lại nhé.');
        }
        try {
            const { id } = await json({ action: 'image' }, { method: 'POST', body: { data: small.slice(small.indexOf(',') + 1) } });
            uploaded.set(image, savedImageRef(id));
        } catch (error) {
            if (error instanceof SavedDesignError && ['network', 'server_error'].includes(error.code)) {
                throw new SavedDesignError('upload_failed', 'Ảnh chưa tải lên được nên mẫu chưa lưu. Bạn kiểm tra mạng rồi thử lại nhé.');
            }
            throw error;
        }
    }

    const { savedDesignId, ...design } = config;
    const body = { ...meta, config: mapStrings(design, text => uploaded.get(text) || text) };
    const create = async () => (await json({ action: 'save' }, { method: 'POST', body: { ...body, requestId } })).design as StoredDesign;
    let saved: StoredDesign;
    if (savedDesignId && !asNew) {
        try {
            saved = (await json({ action: 'save' }, { method: 'POST', body: { ...body, id: savedDesignId, revision: await knownRevision(savedDesignId) } })).design;
        } catch (error) {
            if (!(error instanceof SavedDesignError) || error.code !== 'not_found') throw error;
            saved = await create(); // mẫu cũ đã bị xoá hoặc thuộc máy khác
        }
    } else {
        saved = await create();
    }
    rememberRevision(saved);
    return saved;
};

export const listDesigns = async (): Promise<StoredDesign[]> => (await json({ action: 'list' })).designs;

const withImages = async (config: FrameConfig, action: string, token: string | undefined, toUrl: (blob: Blob, id: string) => Promise<string> | string) => {
    const urls = new Map(await Promise.all(savedImageIds(config).map(async id =>
        [savedImageRef(id), await toUrl(await (await request({ action, id }, { token })).blob(), id)] as const)));
    return mapStrings(config, text => urls.get(text) || text);
};

/** Mở lại mẫu của mình, ảnh riêng được tải kèm vào thiết kế. */
export const openDesign = async (id: string): Promise<{ design: StoredDesign; config: FrameConfig }> => {
    const { config: stored, ...design } = (await json({ action: 'get', id })).design;
    const config = await withImages(stored, 'image', undefined, async (blob, imageId) => {
        const dataUrl = await blobToDataUrl(blob);
        uploaded.set(dataUrl, savedImageRef(imageId));
        return dataUrl;
    });
    rememberRevision(design);
    return { design, config: { ...config, savedDesignId: design.id } };
};

export const shareDesign = async (id: string, note: string): Promise<StoredDesign> =>
    (await json({ action: 'share', id }, { method: 'POST', body: { shared: true, consent: true, note } })).design;
export const unshareDesign = async (id: string): Promise<StoredDesign> =>
    (await json({ action: 'share', id }, { method: 'POST', body: { shared: false } })).design;
export const deleteDesign = async (id: string): Promise<void> => { await json({ action: 'design', id }, { method: 'DELETE' }); };

/** Phần của nhân viên: chỉ thấy mẫu khách đang chia sẻ. */
export const listConsultDesigns = (token: string, filter: Record<string, string>): Promise<{ designs: ConsultDesign[]; next: number | null }> =>
    json({ action: 'staff-list', ...filter }, { token });
export const updateConsultDesign = async (token: string, id: string, change: { status?: string; staffNote?: string }): Promise<ConsultDesign> =>
    (await json({ action: 'staff-update', id }, { method: 'POST', body: change, token })).design;
/** Ảnh trả về dạng blob chỉ dùng được trong tab này; nơi gọi tự thu hồi. */
export const openConsultDesign = async (token: string, id: string): Promise<{ design: ConsultDesign; config: FrameConfig; imageUrls: string[] }> => {
    const { config: stored, ...design } = (await json({ action: 'staff-get', id }, { token })).design;
    const imageUrls: string[] = [];
    const config = await withImages(stored, 'staff-image', token, blob => {
        const url = URL.createObjectURL(blob);
        imageUrls.push(url);
        return url;
    });
    return { design, config, imageUrls };
};
