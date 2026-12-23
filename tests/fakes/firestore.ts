// Firestore giả trong bộ nhớ, đủ cho orderService. Transaction khoá lạc quan như thật:
// đọc ghi nhận phiên bản, commit thất bại và chạy lại nếu tài liệu đã đổi; ghi là tất cả hoặc không gì.
type Ref = { path: string };
export const store = { docs: new Map<string, any>(), versions: new Map<string, number>(), calls: 0, failAt: 0, jitter: () => 0 };

/** Mỗi lần gọi mạng đi qua đây: chờ ngẫu nhiên, và từ lần thứ failAt trở đi thì mất mạng. */
const network = async () => {
    store.calls++;
    const lost = store.failAt > 0 && store.calls >= store.failAt;
    for (let i = store.jitter(); i > 0; i--) await Promise.resolve();
    if (lost) throw new Error('mất mạng');
};
const write = (path: string, value: any) => {
    if (value === undefined) store.docs.delete(path); else store.docs.set(path, value);
    store.versions.set(path, (store.versions.get(path) || 0) + 1);
};
const merge = (current: any, updates: any) => {
    const next = { ...current };
    for (const [k, v] of Object.entries<any>(updates)) next[k] = v && typeof v === 'object' && '__inc' in v ? (next[k] || 0) + v.__inc : v;
    return next;
};
const snapshot = (ref: Ref) => {
    const data = store.docs.get(ref.path);
    return { exists: () => data !== undefined, data: () => structuredClone(data), ref };
};

export const doc = (_db: unknown, ...segments: string[]): Ref => {
    const path = segments.join('/');
    const parts = path.split('/');
    if (parts.includes('') || parts.length % 2) throw new Error(`Đường dẫn sai: ${path}`);
    return { path };
};
export const collection = (_db: unknown, path: string) => ({ path });
export const increment = (n: number) => ({ __inc: n });
export const serverTimestamp = () => 0;
export const getDoc = async (ref: Ref) => { await network(); return snapshot(ref); };
export const getDocFromCache = getDoc;
export const updateDoc = async (ref: Ref, updates: any) => {
    await network();
    if (!store.docs.has(ref.path)) throw new Error('Không có tài liệu');
    write(ref.path, merge(store.docs.get(ref.path), updates));
};
export const setDoc = async (ref: Ref, data: any, options?: { merge?: boolean }) => {
    await network();
    write(ref.path, merge(options?.merge ? store.docs.get(ref.path) : {}, data));
};
export const deleteDoc = async (ref: Ref) => { await network(); write(ref.path, undefined); };

export const runTransaction = async (_db: unknown, body: (t: any) => Promise<any>) => {
    for (let attempt = 0; attempt < 5; attempt++) {
        const seen = new Map<string, number>();
        const writes: [string, any][] = [];
        const result = await body({
            get: async (ref: Ref) => {
                if (writes.length) throw new Error('Transaction phải đọc hết rồi mới ghi');
                await network();
                seen.set(ref.path, store.versions.get(ref.path) || 0);
                return snapshot(ref);
            },
            update: (ref: Ref, updates: any) => { writes.push([ref.path, updates]); },
            delete: (ref: Ref) => { writes.push([ref.path, undefined]); },
        });
        await network();
        if ([...seen].some(([path, version]) => (store.versions.get(path) || 0) !== version)) continue;
        writes.forEach(([path, updates]) => write(path, updates && merge(store.docs.get(path), updates)));
        return result;
    }
    throw new Error('Quá nhiều lần tranh chấp');
};

const unused = () => { throw new Error('Test không dùng hàm này'); };
export const getDocs = unused, query = unused, orderBy = unused, where = unused, limit = unused, getCountFromServer = unused, addDoc = unused;
