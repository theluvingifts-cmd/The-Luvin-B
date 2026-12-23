// Nối dịch vụ mẫu đã lưu với Firestore và Storage bằng quyền server (firebase-admin).
// Trình duyệt không đọc thẳng được các collection và thư mục này: rules hiện có chặn mặc định.
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Query } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { timingSafeEqual } from 'node:crypto';
import { createCatalog } from './catalog.js';
import { LIMITS } from './service.js';
import { parsePublicUpload } from './urls.js';
import { ApiError, type Files, type ReadPublicUpload, type SavedDesignRecord, type Store } from './types.js';

const PRODUCTION_PROJECT = 'the-luvin';
const PRODUCTION_BUCKET = 'the-luvin.firebasestorage.app';

// Cùng danh sách với isVerifiedAdmin() trong firestore.rules
const OWNER_EMAILS = new Set(['theluvin.gifts@gmail.com', 'theluvingifts@gmail.com', 'jinbduong@gmail.com', 'ngominh@gmail.com']);

const readServiceAccount = () => {
    const env = process.env;
    if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        try { return JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON); } catch { return null; }
    }
    if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
        return { projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') };
    }
    return null;
};

/**
 * Bản xem thử trên Vercel không bao giờ chạm Firebase thật, kể cả khi nó được cấp chung khoá:
 * phải có khoá của một dự án thử nghiệm riêng, không có thì tính năng tắt.
 */
const getPreviewApp = () => {
    let account: { project_id?: string } | null = null;
    try { account = JSON.parse(process.env.SAVED_DESIGNS_TEST_SERVICE_ACCOUNT_JSON || 'null'); } catch { /* coi như chưa có */ }
    const bucket = process.env.SAVED_DESIGNS_TEST_BUCKET || '';
    if (!account?.project_id || account.project_id === PRODUCTION_PROJECT || !bucket || bucket.startsWith(`${PRODUCTION_PROJECT}.`)) {
        throw new ApiError(503, 'preview_not_configured', 'Bản xem thử chưa nối với Firebase thử nghiệm nên chưa lưu được mẫu.');
    }
    const name = 'saved-designs-test';
    return { app: getApps().find(app => app.name === name) || initializeApp({ credential: cert(account as object) }, name), bucket };
};

const getApp = (): App => {
    const existing = getApps().find(app => app.name === '[DEFAULT]'); // api/send-email.js dùng chung app này
    if (existing) return existing;
    const account = readServiceAccount();
    if (!account) throw new ApiError(503, 'not_configured', 'Tính năng lưu mẫu chưa được cấu hình trên máy chủ.');
    return initializeApp({ credential: cert(account) });
};

export const connectFirebase = () => {
    const { app, bucket: bucketName } = process.env.VERCEL_ENV === 'preview' ? getPreviewApp() : { app: getApp(), bucket: PRODUCTION_BUCKET };
    const db = getFirestore(app);
    const bucket = getStorage(app).bucket(bucketName);

    const designs = async (query: Query) => (await query.get()).docs.map(doc => doc.data() as SavedDesignRecord);

    const store: Store = {
        async get<T>(collection: string, id: string) {
            const snap = await db.collection(collection).doc(id).get();
            return snap.exists ? snap.data() as T : null;
        },
        transaction: run => db.runTransaction(tx => run({
            async get<T>(collection: string, id: string) {
                const snap = await tx.get(db.collection(collection).doc(id));
                return snap.exists ? snap.data() as T : null;
            },
            set: (collection, id, value) => { tx.set(db.collection(collection).doc(id), value); },
            delete: (collection, id) => { tx.delete(db.collection(collection).doc(id)); },
        })),
        designsOfOwner: ownerHash => designs(db.collection('saved_designs').where('ownerHash', '==', ownerHash).limit(100)),
        sharedDesigns({ from = 0, before, limit }) {
            // Chỉ mẫu đang chia sẻ mới có trường sharedAt, nên điều kiện này loại hết mẫu riêng tư
            let query: Query = db.collection('saved_designs').where('sharedAt', '>=', from).orderBy('sharedAt', 'desc');
            if (before !== undefined) query = query.where('sharedAt', '<', before);
            return designs(query.limit(limit));
        },
        expired: async (collection, field, now, limit) =>
            (await db.collection(collection).where(field, '<', now).limit(limit).get()).docs.map(doc => doc.id),
    };

    const files: Files = {
        put: (path, bytes, contentType) => bucket.file(path).save(bytes, { contentType, resumable: false, metadata: { cacheControl: 'private, no-store' } }),
        get: async path => (await bucket.file(path).download())[0],
        delete: async path => { await bucket.file(path).delete({ ignoreNotFound: true }); },
    };

    const findInCatalog = createCatalog(async () => {
        const lists = await Promise.all(['templates', 'lego_parts', 'backgrounds', 'frames'].map(name => db.collection(name).get()));
        return lists.flatMap(list => list.docs.map(doc => doc.data()));
    });

    const readPublicUpload: ReadPublicUpload = async url => {
        const upload = parsePublicUpload(url, bucketName);
        // Không bao giờ tự tải từ trang ngoài: tránh bị lợi dụng để gọi địa chỉ lạ
        if (!upload) throw new ApiError(422, 'external_image', 'Có ảnh lấy từ trang khác. Bạn tải ảnh đó về máy rồi thêm lại giúp shop nhé.');
        const missing = () => new ApiError(422, 'image_gone', 'Có ảnh cũ không còn trên web. Bạn thêm lại ảnh đó rồi lưu nhé.');
        const file = bucket.file(upload.path);
        const [exists] = await file.exists();
        if (!exists) throw missing();
        const [metadata] = await file.getMetadata();
        // Phải có đúng mã tải trong link, biết mỗi đường dẫn thì không lấy được ảnh
        const given = Buffer.from(upload.token);
        const tokens = String(metadata.metadata?.firebaseStorageDownloadTokens || '').split(',').filter(Boolean).map(token => Buffer.from(token));
        if (!tokens.some(token => token.length === given.length && timingSafeEqual(token, given))) throw missing();
        if (Number(metadata.size) > LIMITS.imageBytes) throw new ApiError(413, 'image_too_large', 'Có ảnh cũ quá lớn. Bạn thêm lại ảnh đó, web sẽ tự nén.');
        return (await file.download())[0];
    };

    /** Trả về email nếu là quản trị viên đã xác minh email; nhân viên kho chỉ xem đơn hàng nên không có quyền. */
    const verifyStaff = async (token: string): Promise<string> => {
        let user;
        try {
            user = await getAuth(app).verifyIdToken(token, true);
        } catch {
            throw new ApiError(401, 'staff_login', 'Phiên đăng nhập đã hết hạn, bạn đăng nhập lại nhé.');
        }
        const email = (user.email || '').trim().toLowerCase();
        const denied = () => new ApiError(403, 'staff_only', 'Tài khoản này không có quyền xem mẫu khách.');
        if (!email) throw denied();
        if (!OWNER_EMAILS.has(email)) {
            const staff = (await db.collection('config').doc('general').get()).data()?.staff;
            const isAdmin = Array.isArray(staff) && staff.some(s => String(s?.email || '').trim().toLowerCase() === email && s?.role === 'admin');
            if (!isAdmin) throw denied();
        }
        if (user.email_verified !== true) throw new ApiError(403, 'email_unverified', 'Email của tài khoản này chưa xác minh.');
        return email;
    };

    return { store, files, findInCatalog, readPublicUpload, verifyStaff };
};
