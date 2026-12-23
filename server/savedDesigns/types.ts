// Mẫu khách lưu trên web. Đây KHÔNG phải đơn hàng: module này không import gì về đơn, tồn kho hay thanh toán.

export const SAVED_STATUSES = ['Cần tư vấn', 'Đang tư vấn', 'Đã chốt', 'Đã đóng'] as const;
export type SavedStatus = typeof SAVED_STATUSES[number];

export interface SavedDesignRecord {
    id: string;
    code: string;
    ownerHash: string;
    editor: 'popup' | 'studio';
    templateId: string;
    templateName: string;
    previewUrl: string;
    note: string;
    configJson: string;
    imageIds: string[];
    revision: number;
    createdAt: number;
    updatedAt: number;
    expiresAt: number;
    /** Chỉ có mặt khi khách đang chia sẻ cho shop; bỏ chia sẻ thì xoá hẳn trường này. */
    sharedAt?: number;
    consentVersion?: string;
    status?: SavedStatus;
    staffNote?: string;
    statusBy?: string;
    statusAt?: number;
}

export interface SavedImageRecord {
    id: string;
    ownerHash: string;
    contentType: string;
    size: number;
    ready: boolean;
    designIds: string[];
    createdAt: number;
    /** Có mặt khi ảnh chưa gắn vào mẫu nào; quá hạn thì được dọn. */
    orphanAt?: number;
}

export interface OwnerRecord { designCount: number; imageBytes: number }
export interface LimitRecord { saves: number; uploads: number; bytes: number; expiresAt: number }

export type Collection = 'saved_designs' | 'saved_design_codes' | 'saved_design_images' | 'saved_design_owners' | 'saved_design_limits';

export interface Tx {
    get<T>(collection: Collection, id: string): Promise<T | null>;
    set(collection: Collection, id: string, value: object): void;
    delete(collection: Collection, id: string): void;
}

export interface Store {
    get<T>(collection: Collection, id: string): Promise<T | null>;
    transaction<T>(run: (tx: Tx) => Promise<T>): Promise<T>;
    designsOfOwner(ownerHash: string): Promise<SavedDesignRecord[]>;
    /** Mẫu đang chia sẻ, mới nhất trước. */
    sharedDesigns(range: { from?: number; before?: number; limit: number }): Promise<SavedDesignRecord[]>;
    expired(collection: Collection, field: 'expiresAt' | 'orphanAt', now: number, limit: number): Promise<string[]>;
}

export interface Files {
    put(path: string, bytes: Buffer, contentType: string): Promise<void>;
    get(path: string): Promise<Buffer>;
    delete(path: string): Promise<void>;
}

export class ApiError extends Error {
    constructor(public status: number, public code: string, message: string) { super(message); }
}
