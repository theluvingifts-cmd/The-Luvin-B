import { createHash, randomBytes } from 'node:crypto';
import {
    ApiError, SAVED_STATUSES,
    type DeletionRecord, type Files, type FindInCatalog, type LimitRecord, type OwnerRecord, type ReadPublicUpload, type SavedDesignRecord, type SavedImageRecord, type SavedStatus, type Store, type Tx,
} from './types.js';
import { isUrlLike, scanConfig } from './urls.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const SCHEMA = 2; // từ bản này mọi địa chỉ ảnh đã được đối chiếu với danh mục
export const LIMITS = {
    imageBytes: 3 * 1024 * 1024,
    ownerImageBytes: 60 * 1024 * 1024,
    ownerDesigns: 30,
    imagesPerDesign: 30,
    configBytes: 700 * 1024,
    noteLength: 2000,
    keepPrivateMs: 180 * DAY,
    keepSharedMs: 365 * DAY,
    orphanMs: DAY,
    // Mạng di động dùng chung địa chỉ IP nên giới hạn theo IP để rộng, chủ yếu chặn spam
    ipSaves: 300,
    ipUploads: 600,
    ipBytes: 500 * 1024 * 1024,
};

export const CONSENT_VERSION = '2026-12-23';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ ký tự dễ nhầm: I L O 0 1

export const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const normalizeCode = (value: unknown) => {
    const raw = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^LV/, '');
    return raw.length === 8 ? `LV-${raw}` : '';
};
/** Mã suy ra một chiều từ id bí mật: gửi lặp cùng lúc vẫn ra cùng một mã, mà từ mã không tìm ngược được id. */
const codeFor = (id: string, attempt: number) => {
    const bytes = createHash('sha256').update(`code:${id}:${attempt}`).digest();
    return `LV-${Array.from({ length: 8 }, (_, i) => CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]).join('')}`;
};
const imagePath = (image: Pick<SavedImageRecord, 'ownerHash' | 'file'>) => `saved-designs/${image.ownerHash}/${image.file}`;

/** Nhận dạng ảnh theo nội dung, không tin loại file do trình duyệt khai. */
export const sniffImage = (bytes: Buffer): string | null => {
    if (bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length > 12 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (bytes.length > 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    return null;
};

const invalid = (code: string, message: string) => new ApiError(400, code, message);
const notFound = () => new ApiError(404, 'not_found', 'Không tìm thấy mẫu.');
const text = (value: unknown, max: number) => (typeof value === 'string' ? value : '').trim().slice(0, max);

const parseConfig = (config: unknown) => {
    const c = config as Record<string, unknown> | null;
    if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.frameId !== 'string' || !Array.isArray(c.characters)) throw invalid('bad_config', 'Thiết kế không hợp lệ.');
    if (Buffer.byteLength(JSON.stringify(c)) > LIMITS.configBytes) throw new ApiError(413, 'config_too_large', 'Thiết kế quá lớn, chưa lưu được.');
    return c;
};

const isShared = (design: SavedDesignRecord | null): design is SavedDesignRecord => design?.sharedAt !== undefined && design.schema === SCHEMA;

const toOwnerView = (d: SavedDesignRecord, withConfig = false) => ({
    id: d.id, code: d.code, editor: d.editor, templateId: d.templateId, templateName: d.templateName, previewUrl: d.previewUrl,
    note: d.note, revision: d.revision, createdAt: d.createdAt, updatedAt: d.updatedAt, expiresAt: d.expiresAt, shared: d.sharedAt !== undefined,
    ...(withConfig ? { config: JSON.parse(d.configJson) } : {}),
});

const toStaffView = (d: SavedDesignRecord, withConfig = false) => ({
    ...toOwnerView(d, withConfig), sharedAt: d.sharedAt, status: d.status, staffNote: d.staffNote || '', statusBy: d.statusBy || '', statusAt: d.statusAt,
});

const without = <T extends object, K extends keyof T>(value: T, ...keys: K[]) => {
    const copy = { ...value };
    for (const key of keys) delete copy[key];
    return copy as Omit<T, K>;
};

interface Sources { findInCatalog: FindInCatalog; readPublicUpload: ReadPublicUpload }

export const createSavedDesignService = (store: Store, files: Files, { findInCatalog, readPublicUpload }: Sources, clock: () => number = Date.now) => {
    const limitId = (ip: string) => `${new Date(clock()).toISOString().slice(0, 10)}_${sha256(ip).slice(0, 32)}`;

    const readUsage = async (tx: Tx, ownerHash: string, ip: string) => ({
        owner: await tx.get<OwnerRecord>('saved_design_owners', ownerHash) || { designCount: 0, imageBytes: 0 },
        limit: await tx.get<LimitRecord>('saved_design_limits', limitId(ip)) || { saves: 0, uploads: 0, bytes: 0, expiresAt: clock() + 2 * DAY },
    });

    const tooMany = () => new ApiError(429, 'rate_limited', 'Hôm nay mạng này đã lưu quá nhiều. Bạn thử lại vào ngày mai nhé.');

    /** Gỡ ảnh khỏi một mẫu; ảnh không còn mẫu nào dùng thì chờ dọn. Trả về ảnh vừa mồ côi. */
    const detach = (tx: Tx, images: (SavedImageRecord | null)[], designId: string, orphanAt: number) => {
        const orphans: string[] = [];
        for (const image of images) {
            if (!image) continue;
            const designIds = image.designIds.filter(id => id !== designId);
            if (!designIds.length) orphans.push(image.id);
            tx.set('saved_design_images', image.id, { ...without(image, 'orphanAt'), designIds, ...(designIds.length ? {} : { orphanAt }) });
        }
        return orphans;
    };

    /**
     * Xoá file rồi mới bỏ phiếu chờ xoá và trả dung lượng. Storage lỗi thì phiếu còn nguyên để lần dọn sau thử lại;
     * chạy trùng nhau cũng chỉ trả dung lượng một lần.
     */
    const finishDeletion = async (id: string) => {
        const pending = await store.get<DeletionRecord>('saved_design_deletions', id);
        if (!pending) return;
        let deleted = true;
        try {
            await files.delete(pending.path);
        } catch (error) {
            deleted = false;
            console.error('saved-designs delete', id, error);
        }
        await store.transaction(async tx => {
            const current = await tx.get<DeletionRecord>('saved_design_deletions', id);
            if (!current || current.version !== pending.version) return; // lần khác đã xử lý, hoặc vừa có file ghi trễ
            if (!deleted) {
                tx.set('saved_design_deletions', id, { ...current, version: current.version + 1, retryAt: clock() + Math.min(DAY, HOUR * 2 ** Math.min(current.version, 5)) });
                return;
            }
            const owner = await tx.get<OwnerRecord>('saved_design_owners', current.ownerHash);
            tx.delete('saved_design_deletions', id);
            if (owner && current.size) tx.set('saved_design_owners', current.ownerHash, { ...owner, imageBytes: Math.max(0, owner.imageBytes - current.size) });
        });
    };

    /** Chỉ gỡ ảnh đã mồ côi từ trước `cutoff`; ảnh khách vừa tải lại có hạn mới nên được giữ. */
    const removeOrphan = async (imageId: string, cutoff: number) => {
        const file = await store.transaction(async tx => {
            const image = await tx.get<SavedImageRecord>('saved_design_images', imageId);
            if (!image || image.designIds.length || image.orphanAt === undefined || image.orphanAt > cutoff) return null;
            const pending: DeletionRecord = { path: imagePath(image), ownerHash: image.ownerHash, size: image.size, version: 0, retryAt: clock() + HOUR };
            tx.set('saved_design_deletions', image.file, pending);
            tx.delete('saved_design_images', imageId);
            return image.file;
        });
        if (file) await finishDeletion(file);
    };

    const removeDesign = async (id: string, allowed: (design: SavedDesignRecord) => boolean) => {
        const cutoff = clock();
        const orphans = await store.transaction(async tx => {
            const design = await tx.get<SavedDesignRecord>('saved_designs', id);
            if (!design || !allowed(design)) return null;
            const owner = await tx.get<OwnerRecord>('saved_design_owners', design.ownerHash);
            const images = await Promise.all(design.imageIds.map(imageId => tx.get<SavedImageRecord>('saved_design_images', imageId)));
            tx.delete('saved_designs', id);
            tx.delete('saved_design_codes', design.code);
            if (owner) tx.set('saved_design_owners', design.ownerHash, { ...owner, designCount: Math.max(0, owner.designCount - 1) });
            return detach(tx, images, id, cutoff);
        });
        if (!orphans) return false;
        // Mẫu đã xoá xong; file nào xoá lỗi thì lần dọn sau xoá tiếp
        await Promise.allSettled(orphans.map(imageId => removeOrphan(imageId, cutoff)));
        return true;
    };

    const uploadImage = async (ownerHash: string, ip: string, bytes: Buffer) => {
        if (bytes.length > LIMITS.imageBytes) throw new ApiError(413, 'image_too_large', 'Ảnh quá lớn (tối đa 3MB sau khi nén).');
        const contentType = sniffImage(bytes);
        if (!contentType) throw new ApiError(415, 'bad_image', 'File không phải ảnh JPG, PNG hoặc WebP.');
        // Cùng chủ, cùng nội dung thì cùng mã: tải lại không tốn thêm chỗ
        const id = sha256(`${ownerHash}:${sha256(bytes)}`);
        const file = randomBytes(16).toString('hex');
        const image = await store.transaction(async tx => {
            const found = await tx.get<SavedImageRecord>('saved_design_images', id);
            const { owner, limit } = await readUsage(tx, ownerHash, ip);
            if (found) {
                if (found.orphanAt === undefined) return found;
                const kept = { ...found, orphanAt: clock() + LIMITS.orphanMs };
                tx.set('saved_design_images', id, kept);
                return kept;
            }
            if (owner.imageBytes + bytes.length > LIMITS.ownerImageBytes) throw new ApiError(413, 'storage_full', 'Bạn đã dùng hết chỗ lưu ảnh. Xoá bớt mẫu cũ rồi lưu lại nhé.');
            if (limit.uploads >= LIMITS.ipUploads || limit.bytes + bytes.length > LIMITS.ipBytes) throw tooMany();
            const created: SavedImageRecord = { id, file, ownerHash, contentType, size: bytes.length, ready: false, designIds: [], createdAt: clock(), orphanAt: clock() + LIMITS.orphanMs };
            tx.set('saved_design_images', id, created);
            tx.set('saved_design_owners', ownerHash, { ...owner, imageBytes: owner.imageBytes + bytes.length });
            tx.set('saved_design_limits', limitId(ip), { ...limit, uploads: limit.uploads + 1, bytes: limit.bytes + bytes.length });
            return created;
        });
        if (image.ready) return { id };

        await files.put(imagePath(image), bytes, contentType);
        const outcome = await store.transaction(async tx => {
            const current = await tx.get<SavedImageRecord>('saved_design_images', id);
            if (current?.file === image.file) {
                tx.set('saved_design_images', id, { ...current, ready: true });
                return 'ready';
            }
            // Ảnh bị dọn trong lúc file đang ghi: xếp file ghi trễ vào hàng chờ xoá, không để sót
            const pending = await tx.get<DeletionRecord>('saved_design_deletions', image.file);
            tx.set('saved_design_deletions', image.file, pending
                ? { ...pending, version: pending.version + 1, retryAt: clock() }
                : { path: imagePath(image), ownerHash, size: 0, version: 0, retryAt: clock() } satisfies DeletionRecord);
            return current?.ready ? 'replaced' : 'lost';
        });
        if (outcome !== 'ready') await finishDeletion(image.file);
        if (outcome === 'lost') throw new ApiError(503, 'try_again', 'Ảnh chưa tải lên xong, bạn thử lại nhé.');
        return { id };
    };

    const ownDesign = async (ownerHash: string, id: string) => {
        const design = await store.get<SavedDesignRecord>('saved_designs', id);
        if (!design || design.ownerHash !== ownerHash) throw notFound();
        return design;
    };

    const sharedDesign = async (id: string) => {
        const design = await store.get<SavedDesignRecord>('saved_designs', id);
        if (!isShared(design)) throw notFound();
        return design;
    };

    return {
        uploadImage,

        /** Ảnh khách tải lên theo kiểu cũ có link công khai: chép thành ảnh riêng. File cũ giữ nguyên vì có thể thuộc đơn hàng. */
        async importImage(ownerHash: string, ip: string, url: unknown) {
            if (typeof url !== 'string' || url.length > 2000) throw invalid('bad_image', 'Ảnh không hợp lệ.');
            return uploadImage(ownerHash, ip, await readPublicUpload(url));
        },

        async save(ownerHash: string, ip: string, input: Record<string, unknown>) {
            const config = parseConfig(input.config);
            const isKnown = async (value: unknown) => typeof value === 'string' && (await findInCatalog([value])).has(value);
            // Ảnh xem trước chỉ để minh hoạ: không phải ảnh danh mục thì bỏ, không chặn việc lưu
            if (config.previewImageUrl !== undefined && !await isKnown(config.previewImageUrl)) delete config.previewImageUrl;
            const { imageIds, urls } = scanConfig(config);
            const known = await findInCatalog(urls);
            const foreign = urls.filter(url => !known.has(url));
            if (foreign.length) throw new ApiError(422, 'foreign_url', 'Có ảnh chưa được chuyển thành ảnh riêng.', { urls: foreign });
            if (imageIds.length > LIMITS.imagesPerDesign) throw invalid('too_many_images', `Mỗi mẫu tối đa ${LIMITS.imagesPerDesign} ảnh.`);
            const updating = typeof input.id === 'string' && input.id !== '';
            const requestId = text(input.requestId, 100);
            if (!updating && !/^[\w-]{16,100}$/.test(requestId)) throw invalid('bad_request', 'Yêu cầu lưu không hợp lệ.');
            // Bấm liên tiếp hoặc gửi lại cùng một lần lưu đều ra cùng một mẫu
            const id = updating ? input.id as string : sha256(`${ownerHash}:${requestId}`).slice(0, 40);
            if (!/^[0-9a-f]{40}$/.test(id)) throw notFound();
            const fields = {
                editor: input.editor === 'studio' ? 'studio' as const : 'popup' as const,
                templateId: text(input.templateId, 128),
                templateName: text(input.templateName, 200),
                previewUrl: isUrlLike(String(input.previewUrl ?? '')) && await isKnown(input.previewUrl) ? input.previewUrl as string : '',
                configJson: JSON.stringify(config),
                schema: SCHEMA,
                imageIds,
            };
            return store.transaction(async tx => {
                const current = await tx.get<SavedDesignRecord>('saved_designs', id);
                if (current && current.ownerHash !== ownerHash) throw notFound();
                if (current && !updating) return toOwnerView(current);
                if (!current && updating) throw notFound();
                if (current && input.revision !== current.revision) throw new ApiError(409, 'conflict', 'Mẫu này vừa được sửa ở một tab khác.');

                const { owner, limit } = await readUsage(tx, ownerHash, ip);
                const allImageIds = [...new Set([...imageIds, ...(current?.imageIds || [])])];
                const images = new Map(await Promise.all(allImageIds.map(async imageId =>
                    [imageId, await tx.get<SavedImageRecord>('saved_design_images', imageId)] as const)));
                for (const imageId of imageIds) {
                    const image = images.get(imageId);
                    if (!image || image.ownerHash !== ownerHash || !image.ready) throw invalid('missing_image', 'Có ảnh chưa tải lên xong.');
                }
                if (limit.saves >= LIMITS.ipSaves) throw tooMany();

                let code = current?.code;
                if (!current) {
                    if (owner.designCount >= LIMITS.ownerDesigns) throw new ApiError(409, 'too_many_designs', `Bạn đã lưu ${LIMITS.ownerDesigns} mẫu. Xoá bớt mẫu cũ rồi lưu tiếp nhé.`);
                    for (let i = 0; !code && i < 5; i++) {
                        const candidate = codeFor(id, i);
                        const taken = await tx.get<{ designId: string }>('saved_design_codes', candidate);
                        if (!taken || taken.designId === id) code = candidate;
                    }
                    if (!code) throw new ApiError(503, 'try_again', 'Chưa tạo được mã mẫu, bạn thử lại nhé.');
                }

                const now = clock();
                const design: SavedDesignRecord = {
                    ...(current || { id, code: code!, ownerHash, note: '', createdAt: now }),
                    ...fields,
                    revision: (current?.revision || 0) + 1,
                    updatedAt: now,
                    expiresAt: now + (current?.sharedAt !== undefined ? LIMITS.keepSharedMs : LIMITS.keepPrivateMs),
                };
                tx.set('saved_designs', id, design);
                if (!current) {
                    tx.set('saved_design_codes', design.code, { designId: id });
                    tx.set('saved_design_owners', ownerHash, { ...owner, designCount: owner.designCount + 1 });
                }
                tx.set('saved_design_limits', limitId(ip), { ...limit, saves: limit.saves + 1 });
                for (const imageId of imageIds) {
                    const image = images.get(imageId)!;
                    if (!image.designIds.includes(id)) tx.set('saved_design_images', imageId, { ...without(image, 'orphanAt'), designIds: [...image.designIds, id] });
                }
                detach(tx, (current?.imageIds || []).filter(imageId => !imageIds.includes(imageId)).map(imageId => images.get(imageId) || null), id, now + LIMITS.orphanMs);
                return toOwnerView(design);
            });
        },

        async list(ownerHash: string) {
            return (await store.designsOfOwner(ownerHash)).sort((a, b) => b.updatedAt - a.updatedAt).map(d => toOwnerView(d));
        },

        async get(ownerHash: string, id: string) {
            return toOwnerView(await ownDesign(ownerHash, id), true);
        },

        async remove(ownerHash: string, id: string) {
            if (!await removeDesign(id, design => design.ownerHash === ownerHash)) throw notFound();
        },

        /** Khách đồng ý cho shop xem mẫu, hoặc rút lại. */
        async setShared(ownerHash: string, id: string, shared: boolean, consent: unknown, note?: unknown) {
            if (shared && consent !== true) throw invalid('consent_required', 'Bạn cần đồng ý cho shop xem mẫu.');
            return store.transaction(async tx => {
                const design = await tx.get<SavedDesignRecord>('saved_designs', id);
                if (!design || design.ownerHash !== ownerHash) throw notFound();
                const now = clock();
                const nextNote = typeof note === 'string' ? text(note, LIMITS.noteLength) : design.note;
                const next: SavedDesignRecord = shared
                    ? { ...design, note: nextNote, sharedAt: design.sharedAt ?? now, consentVersion: CONSENT_VERSION, status: design.status && design.status !== 'Đã đóng' ? design.status : 'Cần tư vấn', expiresAt: now + LIMITS.keepSharedMs }
                    : { ...without(design, 'sharedAt', 'consentVersion'), expiresAt: now + LIMITS.keepPrivateMs };
                tx.set('saved_designs', id, next);
                return toOwnerView(next);
            });
        },

        async readImage(imageId: string, viewer: { ownerHash?: string; staff?: boolean }) {
            const image = /^[0-9a-f]{64}$/.test(imageId) ? await store.get<SavedImageRecord>('saved_design_images', imageId) : null;
            let allowed = !!image && image.ready && !!viewer.ownerHash && image.ownerHash === viewer.ownerHash;
            if (!allowed && image?.ready && viewer.staff) {
                const designs = await Promise.all(image.designIds.map(id => store.get<SavedDesignRecord>('saved_designs', id)));
                allowed = designs.some(isShared);
            }
            if (!allowed || !image) throw new ApiError(404, 'not_found', 'Không tìm thấy ảnh.');
            return { contentType: image.contentType, bytes: await files.get(imagePath(image)) };
        },

        async staffList(filter: { code?: string; status?: string; from?: number; to?: number; before?: number }) {
            const pageSize = 50;
            if (filter.code) {
                const code = normalizeCode(filter.code);
                const found = code ? await store.get<{ designId: string }>('saved_design_codes', code) : null;
                const design = found ? await store.get<SavedDesignRecord>('saved_designs', found.designId) : null;
                return { designs: isShared(design) ? [toStaffView(design)] : [], next: null };
            }
            const designs: SavedDesignRecord[] = [];
            let before = Math.min(filter.before ?? Infinity, filter.to ?? Infinity);
            // Lọc trạng thái sau khi đọc, để không phải tạo chỉ mục ghép trên Firestore
            for (let round = 0; round < 5; round++) {
                const batch = await store.sharedDesigns({ from: filter.from, before: Number.isFinite(before) ? before : undefined, limit: 100 });
                for (const design of batch) {
                    if (design.sharedAt === undefined) continue; // không bao giờ để lọt mẫu chưa chia sẻ
                    before = design.sharedAt;
                    if (!isShared(design)) continue;
                    if (filter.status && design.status !== filter.status) continue;
                    designs.push(design);
                    if (designs.length === pageSize) return { designs: designs.map(d => toStaffView(d)), next: before };
                }
                if (batch.length < 100) return { designs: designs.map(d => toStaffView(d)), next: null };
            }
            return { designs: designs.map(d => toStaffView(d)), next: before };
        },

        async staffGet(id: string) {
            return toStaffView(await sharedDesign(id), true);
        },

        async staffUpdate(id: string, input: { status?: unknown; staffNote?: unknown }, email: string) {
            if (input.status !== undefined && !SAVED_STATUSES.includes(input.status as SavedStatus)) throw invalid('bad_status', 'Trạng thái không hợp lệ.');
            return store.transaction(async tx => {
                const design = await tx.get<SavedDesignRecord>('saved_designs', id);
                if (!isShared(design)) throw notFound();
                const next: SavedDesignRecord = {
                    ...design,
                    ...(input.status !== undefined ? { status: input.status as SavedStatus } : {}),
                    ...(input.staffNote !== undefined ? { staffNote: text(input.staffNote, LIMITS.noteLength) } : {}),
                    statusBy: email,
                    statusAt: clock(),
                };
                tx.set('saved_designs', id, next);
                return toStaffView(next);
            });
        },

        /** Dọn từng ít một: mẫu quá hạn, ảnh không còn dùng, bộ đếm cũ. */
        async cleanup() {
            const now = clock();
            // Một mục lỗi không được chặn các mục còn lại
            const each = async (ids: string[], run: (id: string) => Promise<unknown>) => {
                for (const id of ids) await run(id).catch(error => console.error('saved-designs cleanup', id, error));
            };
            await each(await store.expired('saved_design_deletions', 'retryAt', now, 5), finishDeletion);
            await each(await store.expired('saved_designs', 'expiresAt', now, 3), id => removeDesign(id, design => design.expiresAt < now));
            await each(await store.expired('saved_design_images', 'orphanAt', now, 5), id => removeOrphan(id, now));
            const old = await store.expired('saved_design_limits', 'expiresAt', now, 10);
            if (old.length) await store.transaction(async tx => { for (const id of old) tx.delete('saved_design_limits', id); });
        },
    };
};

export type SavedDesignService = ReturnType<typeof createSavedDesignService>;
