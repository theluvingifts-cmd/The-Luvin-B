// Nối dịch vụ mẫu đã lưu với Firestore và Storage bằng quyền server (firebase-admin).
// Trình duyệt không đọc thẳng được các collection và thư mục này: rules hiện có chặn mặc định.
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Query } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { ApiError, type Files, type SavedDesignRecord, type Store } from './types.js';

const BUCKET = 'the-luvin.firebasestorage.app';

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

const getApp = (): App => {
    if (getApps().length) return getApps()[0]; // api/send-email.js dùng chung app này
    const account = readServiceAccount();
    if (!account) throw new ApiError(503, 'not_configured', 'Tính năng lưu mẫu chưa được cấu hình trên máy chủ.');
    return initializeApp({ credential: cert(account) });
};

export const connectFirebase = () => {
    const app = getApp();
    const db = getFirestore(app);
    const bucket = getStorage(app).bucket(process.env.FIREBASE_STORAGE_BUCKET || BUCKET);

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

    return { store, files, verifyStaff };
};
