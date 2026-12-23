import { randomBytes } from 'node:crypto';
import { sha256, type SavedDesignService } from './service.js';
import { ApiError } from './types.js';

const COOKIE = 'luvin_designs';
const COOKIE_AGE = 400 * 24 * 60 * 60; // mức dài nhất trình duyệt cho phép

export interface Backend {
    service: SavedDesignService;
    verifyStaff(token: string): Promise<string>;
}

const header = (req: any, name: string): string => {
    const value = req.headers[name];
    return Array.isArray(value) ? value[0] : value || '';
};

const readOwnerKey = (req: any) => {
    const match = header(req, 'cookie').split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`));
    const key = match?.slice(COOKIE.length + 1) || '';
    return /^[\w-]{43}$/.test(key) ? key : null;
};

const writeOwnerKey = (req: any, res: any, key: string) => {
    const secure = header(req, 'x-forwarded-proto').split(',')[0] === 'https' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `${COOKIE}=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${COOKIE_AGE}${secure}`);
};

/** Chỉ nhận thao tác ghi từ chính trang web này. */
const assertSameSite = (req: any) => {
    const host = header(req, 'x-forwarded-host') || header(req, 'host');
    let originHost = '';
    try { originHost = new URL(header(req, 'origin')).host; } catch { /* thiếu hoặc sai Origin */ }
    if (!host || originHost !== host) throw new ApiError(403, 'bad_origin', 'Yêu cầu không đến từ trang web của shop.');
};

const clientIp = (req: any) => header(req, 'x-real-ip') || header(req, 'x-forwarded-for').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
const number = (value: unknown) => { const n = Number(value); return value !== undefined && value !== '' && Number.isFinite(n) ? n : undefined; };

export const createSavedDesignHandler = (connect: () => Backend) => async (req: any, res: any) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
        const action = String(req.query.action || '');
        const id = String(req.query.id || '');
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const route = `${req.method} ${action}`;
        if (req.method !== 'GET') assertSameSite(req);

        if (route === 'POST session') {
            writeOwnerKey(req, res, readOwnerKey(req) || randomBytes(32).toString('base64url'));
            return res.status(200).json({ ok: true });
        }

        const backend = connect();
        const { service } = backend;
        const ownerKey = readOwnerKey(req);
        const ownerHash = ownerKey ? sha256(ownerKey) : '';
        const owner = () => {
            if (!ownerHash) throw new ApiError(401, 'no_session', 'Trình duyệt đang chặn cookie nên chưa lưu được mẫu.');
            return ownerHash;
        };
        const staff = () => backend.verifyStaff(header(req, 'authorization').replace(/^Bearer /, ''));
        // Dọn dần dữ liệu quá hạn và file chờ xoá, khỏi cần lịch chạy riêng; dọn lỗi không ảnh hưởng thao tác chính
        const cleanSometimes = async () => {
            if (Math.random() < 0.2) await service.cleanup().catch(error => console.error('saved-designs cleanup', error));
        };
        const sendImage = async (viewer: { ownerHash?: string; staff?: boolean }) => {
            const image = await service.readImage(id, viewer);
            res.setHeader('Content-Type', image.contentType);
            res.setHeader('Content-Security-Policy', "default-src 'none'");
            return res.status(200).send(image.bytes);
        };

        switch (route) {
            case 'GET list': return res.status(200).json({ designs: ownerHash ? await service.list(ownerHash) : [] });
            case 'GET get': return res.status(200).json({ design: await service.get(owner(), id) });
            case 'GET image': return await sendImage({ ownerHash: owner() });
            case 'POST image': {
                if (typeof body.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(body.data)) throw new ApiError(400, 'bad_image', 'Ảnh không hợp lệ.');
                return res.status(200).json(await service.uploadImage(owner(), clientIp(req), Buffer.from(body.data, 'base64')));
            }
            case 'POST image-import': return res.status(200).json(await service.importImage(owner(), clientIp(req), body.url));
            case 'POST save': {
                const design = await service.save(owner(), clientIp(req), body);
                writeOwnerKey(req, res, ownerKey!); // gia hạn cookie mỗi lần lưu
                await cleanSometimes();
                return res.status(200).json({ design });
            }
            case 'POST share': return res.status(200).json({ design: await service.setShared(owner(), id, body.shared === true, body.consent, body.note) });
            case 'DELETE design': await service.remove(owner(), id); await cleanSometimes(); return res.status(200).json({ ok: true });

            case 'GET staff-list': {
                await staff();
                await cleanSometimes();
                const q = req.query;
                return res.status(200).json(await service.staffList({ code: String(q.code || ''), status: String(q.status || ''), from: number(q.from), to: number(q.to), before: number(q.before) }));
            }
            case 'GET staff-get': await staff(); return res.status(200).json({ design: await service.staffGet(id) });
            case 'GET staff-image': await staff(); return await sendImage({ staff: true });
            case 'POST staff-update': return res.status(200).json({ design: await service.staffUpdate(id, body, await staff()) });
            default: throw new ApiError(404, 'unknown_action', 'Không có thao tác này.');
        }
    } catch (error) {
        if (error instanceof ApiError) return res.status(error.status).json({ error: { ...error.details, code: error.code, message: error.message } });
        console.error('saved-designs', error);
        return res.status(500).json({ error: { code: 'server_error', message: 'Máy chủ đang lỗi, bạn thử lại sau ít phút nhé.' } });
    }
};
