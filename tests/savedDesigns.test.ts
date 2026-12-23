import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createCatalog } from '../server/savedDesigns/catalog';
import { createSavedDesignHandler } from '../server/savedDesigns/http';
import { LIMITS, createSavedDesignService, normalizeCode } from '../server/savedDesigns/service';
import { isUrlLike, parsePublicUpload } from '../server/savedDesigns/urls';
import { ApiError, type Collection, type Files, type SavedDesignRecord, type Store } from '../server/savedDesigns/types';

const DAY = 86400000;
const BUCKET = 'the-luvin.firebasestorage.app';
// Ảnh danh mục và ảnh khách cùng thư mục, chỉ khác là có nằm trong dữ liệu danh mục hay không
const link = (name: string) => `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/uploads%2Ftemp%2F${name}?alt=media&token=t-${name}`;
const CATALOG = link('mau.jpg'), STICKER = link('sticker.png'), PERSONAL = link('anh-khach.jpg');
const copy = <T,>(v: T): T => structuredClone(v);

/** Kho trong bộ nhớ: giao dịch chạy lần lượt, lỗi giữa chừng thì không ghi gì. */
const memory = () => {
    const data: Record<string, Map<string, any>> = {};
    const col = (c: string) => (data[c] ??= new Map());
    let queue: Promise<unknown> = Promise.resolve();
    const store: Store = {
        get: async (c, id) => copy(col(c).get(id) ?? null),
        transaction: run => {
            const result = queue.then(async () => {
                const writes: (() => void)[] = [];
                const value = await run({
                    get: async (c, id) => { assert.equal(writes.length, 0, 'phải đọc trước khi ghi'); return copy(col(c).get(id) ?? null); },
                    set: (c, id, v) => { writes.push(() => col(c).set(id, copy(v))); },
                    delete: (c, id) => { writes.push(() => col(c).delete(id)); },
                });
                writes.forEach(write => write());
                return value;
            });
            queue = result.catch(() => {});
            return result;
        },
        designsOfOwner: async owner => [...col('saved_designs').values()].filter(d => d.ownerHash === owner).map(copy),
        sharedDesigns: async ({ from = -Infinity, before = Infinity, limit }) => ([...col('saved_designs').values()] as SavedDesignRecord[])
            .filter(d => d.sharedAt !== undefined && d.sharedAt >= from && d.sharedAt < before).sort((a, b) => b.sharedAt! - a.sharedAt!).slice(0, limit).map(copy),
        expired: async (c, field, now, limit) => [...col(c)].filter(([, v]) => v[field] < now).slice(0, limit).map(([id]) => id),
    };
    const blobs = new Map<string, Buffer>();
    const files: Files & { fail?: boolean; failDelete?: boolean; beforePut?: () => Promise<void>; beforeDelete?: () => Promise<void>; afterDelete?: () => Promise<void> } = {
        put: async (p, b) => { if (files.fail) throw new Error('storage down'); await files.beforePut?.(); blobs.set(p, b); },
        get: async p => blobs.get(p)!,
        delete: async p => { await files.beforeDelete?.(); if (files.failDelete) throw new Error('storage down'); blobs.delete(p); await files.afterDelete?.(); },
    };
    const publicUploads = new Map<string, Buffer>();
    const clock = { now: Date.UTC(2026, 11, 23) };
    const service = createSavedDesignService(store, files, {
        findInCatalog: createCatalog(async () => [{ id: 't1', imageUrl: CATALOG, config: { draggableItems: [{ partId: STICKER }] } }], () => clock.now),
        readPublicUpload: async url => {
            if (!parsePublicUpload(url, BUCKET)) throw new ApiError(422, 'external_image', '');
            const bytes = publicUploads.get(url);
            if (!bytes) throw new ApiError(422, 'image_gone', '');
            return bytes;
        },
    }, () => clock.now);
    return { store, files, blobs, publicUploads, clock, service, col: (c: Collection) => col(c) };
};

const jpeg = (seed: string, size = 64) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size, seed)]);
const config = (...images: string[]) => ({
    frameId: 'lg', background: images[0] ? { type: 'upload', value: `saved-image:${images[0]}` } : { type: 'color', value: '#fff' },
    characters: [{ id: 1, x: 40, y: 55, shirt: { id: 's1' } }], texts: [{ id: 9, content: 'Lan Anh', x: 50, y: 80 }],
    draggableItems: images.slice(1).map((id, i) => ({ id: i, type: 'charm', partId: `saved-image:${id}`, x: 10, y: 20 })), shapes: [],
});
const input = (n: number, ...images: string[]) => ({ requestId: `request-number-${String(n).padStart(4, '0')}`, editor: 'studio', templateId: 't1', templateName: 'Mẫu 1', config: config(...images) });
const A = 'a'.repeat(64), B = 'b'.repeat(64), IP = '1.2.3.4';
const code = (expected: string) => (error: unknown) => error instanceof ApiError && error.code === expected;

test('lưu, mở lại, sửa: giữ đủ chữ, ảnh, vị trí và mã mẫu', async () => {
    const m = memory();
    const { id: image } = await m.service.uploadImage(A, IP, jpeg('1'));
    const saved = await m.service.save(A, IP, input(1, image));
    assert.match(saved.code, /^LV-[A-HJKMNP-Z2-9]{8}$/);
    const opened: any = await m.service.get(A, saved.id);
    assert.deepEqual(opened.config, config(image));
    const next = { ...input(1, image), id: saved.id, revision: saved.revision, config: { ...config(image), frameId: 'sm' } };
    const updated = await m.service.save(A, IP, next);
    assert.deepEqual([updated.code, updated.revision], [saved.code, 2]);
    assert.equal((await m.service.list(A)).length, 1);
    await assert.rejects(m.service.save(A, IP, next), code('conflict'));
});

test('bấm lưu liên tiếp chỉ ra một mẫu', async () => {
    const m = memory();
    const all = await Promise.all([1, 1, 1].map(n => m.service.save(A, IP, input(n))));
    assert.equal(new Set(all.map(d => d.code)).size, 1);
    assert.equal(m.col('saved_designs').size, 1);
    assert.equal(m.col('saved_design_owners').get(A).designCount, 1);
});

test('khách khác không xem, sửa, xoá, chia sẻ hay dùng ảnh được', async () => {
    const m = memory();
    const { id: image } = await m.service.uploadImage(A, IP, jpeg('1'));
    const saved = await m.service.save(A, IP, input(1, image));
    await assert.rejects(m.service.get(B, saved.id), code('not_found'));
    await assert.rejects(m.service.save(B, IP, { ...input(1), id: saved.id, revision: 1 }), code('not_found'));
    await assert.rejects(m.service.remove(B, saved.id), code('not_found'));
    await assert.rejects(m.service.setShared(B, saved.id, true, true), code('not_found'));
    await assert.rejects(m.service.readImage(image, { ownerHash: B }), code('not_found'));
    await assert.rejects(m.service.save(B, IP, input(2, image)), code('missing_image'));
    assert.deepEqual(await m.service.list(B), []);
    // Hai khách tải cùng một ảnh vẫn là hai file riêng
    assert.notEqual((await m.service.uploadImage(B, IP, jpeg('1'))).id, image);
});

test('shop chỉ thấy mẫu khách đã đồng ý chia sẻ, rút lại là hết thấy', async () => {
    const m = memory();
    const { id: image } = await m.service.uploadImage(A, IP, jpeg('1'));
    const saved = await m.service.save(A, IP, input(1, image));
    await assert.rejects(m.service.setShared(A, saved.id, true, undefined), code('consent_required'));
    assert.deepEqual((await m.service.staffList({})).designs, []);
    assert.deepEqual((await m.service.staffList({ code: saved.code })).designs, []);
    await assert.rejects(m.service.staffGet(saved.id), code('not_found'));
    await assert.rejects(m.service.staffUpdate(saved.id, { status: 'Đã chốt' }, 'x'), code('not_found'));
    await assert.rejects(m.service.readImage(image, { staff: true }), code('not_found'));

    await m.service.setShared(A, saved.id, true, true, 'Đổi tên');
    assert.equal((await m.service.staffGet(saved.id)).note, 'Đổi tên');
    assert.equal((await m.service.staffList({ code: saved.code.toLowerCase().replace('-', ' ') })).designs[0].id, saved.id);
    assert.deepEqual((await m.service.staffGet(saved.id) as any).config, config(image));
    assert.deepEqual((await m.service.readImage(image, { staff: true })).bytes, jpeg('1'));

    await m.service.setShared(A, saved.id, false, undefined);
    assert.deepEqual((await m.service.staffList({})).designs, []);
    await assert.rejects(m.service.readImage(image, { staff: true }), code('not_found'));
    assert.ok(!('sharedAt' in m.col('saved_designs').get(saved.id)));
});

test('shop lọc theo trạng thái và thời gian, phân trang không sót', async () => {
    const m = memory();
    const start = m.clock.now;
    for (let i = 0; i < 28; i++) {
        for (const owner of [A, B]) {
            m.clock.now += 1000;
            const saved = await m.service.save(owner, IP, input(i));
            await m.service.setShared(owner, saved.id, true, true);
            if (i < 3) await m.service.staffUpdate(saved.id, { status: 'Đang tư vấn', staffNote: 'ok' }, 'nv@x');
        }
    }
    const first = await m.service.staffList({});
    const second = await m.service.staffList({ before: first.next! });
    assert.equal(new Set([...first.designs, ...second.designs].map(d => d.id)).size, 56);
    assert.equal(second.next, null);
    assert.equal((await m.service.staffList({ status: 'Đang tư vấn' })).designs.length, 6);
    assert.equal((await m.service.staffList({ from: start + 3000, to: start + 6000 })).designs.length, 3);
    await assert.rejects(m.service.staffUpdate(first.designs[0].id, { status: 'Chờ thanh toán' }, 'nv@x'), code('bad_status'));
});

test('ảnh: sai loại, quá lớn, lưu trữ lỗi', async () => {
    const m = memory();
    await assert.rejects(m.service.uploadImage(A, IP, Buffer.from('<svg onload=alert(1)></svg>')), code('bad_image'));
    await assert.rejects(m.service.uploadImage(A, IP, jpeg('1', LIMITS.imageBytes)), code('image_too_large'));
    m.files.fail = true;
    await assert.rejects(m.service.uploadImage(A, IP, jpeg('1')), /storage down/);
    const pending = [...m.col('saved_design_images').keys()][0];
    await assert.rejects(m.service.save(A, IP, input(1, pending)), code('missing_image'));
    m.files.fail = false; // gửi lại thì xong, không tính dung lượng hai lần
    assert.equal((await m.service.uploadImage(A, IP, jpeg('1'))).id, pending);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, jpeg('1').length);
    await m.service.save(A, IP, input(1, pending));
});

test('từ chối cấu hình hỏng, ảnh nhúng thẳng và vượt giới hạn', async () => {
    const m = memory();
    const save = (c: unknown) => m.service.save(A, IP, { ...input(1), config: c });
    await assert.rejects(save(null), code('bad_config'));
    await assert.rejects(save({ ...config(), background: { type: 'upload', value: 'data:image/png;base64,AAAA' } }), code('inline_image'));
    await assert.rejects(save({ ...config(), draggableItems: '[Circular]' }), code('damaged_config'));
    await assert.rejects(save({ ...config(), x: 'a'.repeat(LIMITS.configBytes) }), code('config_too_large'));
    for (let i = 0; i < LIMITS.ownerDesigns; i++) await m.service.save(A, IP, input(i));
    await assert.rejects(m.service.save(A, IP, input(99)), code('too_many_designs'));
});

test('xoá mẫu thì xoá luôn ảnh, trừ ảnh mẫu khác còn dùng', async () => {
    const m = memory();
    const one = (await m.service.uploadImage(A, IP, jpeg('1'))).id, two = (await m.service.uploadImage(A, IP, jpeg('2'))).id;
    const first = await m.service.save(A, IP, input(1, one, two));
    await m.service.save(A, IP, input(2, two));
    await m.service.remove(A, first.id);
    assert.deepEqual([...m.blobs.values()], [jpeg('2')]);
    assert.equal(m.col('saved_design_codes').size, 1);
    assert.deepEqual(m.col('saved_design_owners').get(A), { designCount: 1, imageBytes: jpeg('2').length });
});

test('tự dọn mẫu quá hạn và ảnh bỏ dở, không đụng mẫu còn hạn', async () => {
    const m = memory();
    const used = (await m.service.uploadImage(A, IP, jpeg('1'))).id;
    await m.service.uploadImage(A, IP, jpeg('2'));
    const priv = await m.service.save(A, IP, input(1, used));
    const shared = await m.service.save(A, IP, input(2));
    await m.service.setShared(A, shared.id, true, true);
    m.clock.now += 2 * DAY;
    await m.service.cleanup();
    assert.equal(m.blobs.size, 1);
    m.clock.now += 180 * DAY;
    await m.service.cleanup();
    assert.deepEqual((await m.service.list(A)).map(d => d.id), [shared.id]);
    assert.equal(m.blobs.size, 0);
    await assert.rejects(m.service.get(A, priv.id), code('not_found'));
});

const gate = () => { let open!: () => void; const passed = new Promise<void>(resolve => { open = resolve; }); return { open, passed }; };

test('Storage xoá lỗi: giữ phiếu chờ xoá và dung lượng, dọn lại tới khi xong, chỉ trả dung lượng một lần', async () => {
    const m = memory();
    const { id } = await m.service.uploadImage(A, IP, jpeg('1'));
    const other = await m.service.uploadImage(A, IP, jpeg('2'));
    await m.service.save(A, IP, input(2, other.id));
    const saved = await m.service.save(A, IP, input(1, id));
    const total = jpeg('1').length * 2;
    m.files.failDelete = true;
    await m.service.remove(A, saved.id);
    await assert.rejects(m.service.readImage(id, { ownerHash: A }), code('not_found')); // khách coi như đã xoá
    assert.equal(m.blobs.size, 2);
    assert.equal(m.col('saved_design_deletions').size, 1);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, total);
    m.clock.now += 3 * 3600000;
    await m.service.cleanup(); // vẫn lỗi
    assert.equal(m.col('saved_design_deletions').size, 1);
    m.files.failDelete = false;
    m.clock.now += 5 * 3600000;
    await Promise.all([m.service.cleanup(), m.service.cleanup(), m.service.cleanup()]);
    assert.deepEqual([...m.blobs.values()], [jpeg('2')]);
    assert.equal(m.col('saved_design_deletions').size, 0);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, total / 2);
});

test('máy chủ tắt giữa chừng sau khi gỡ ảnh: lần dọn sau vẫn tìm ra file', async () => {
    const m = memory();
    const { id } = await m.service.uploadImage(A, IP, jpeg('1'));
    const saved = await m.service.save(A, IP, input(1, id));
    const stuck = gate();
    m.files.beforeDelete = () => stuck.passed; // tiến trình cũ không bao giờ xong
    m.service.remove(A, saved.id);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(m.blobs.size, 1);
    m.files.beforeDelete = undefined;
    m.clock.now += 2 * 3600000;
    await m.service.cleanup();
    assert.equal(m.blobs.size, 0);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, 0);
    stuck.open();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, 0);
});

test('tải lại đúng ảnh đó trong lúc file cũ đang xoá: ảnh mới không bị xoá theo', async () => {
    const m = memory();
    const { id } = await m.service.uploadImage(A, IP, jpeg('1'));
    const saved = await m.service.save(A, IP, input(1, id));
    const slow = gate();
    m.files.beforeDelete = () => slow.passed;
    const removing = m.service.remove(A, saved.id);
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal((await m.service.uploadImage(A, IP, jpeg('1'))).id, id);
    const again = await m.service.save(A, IP, input(2, id));
    slow.open();
    await removing;
    assert.deepEqual((await m.service.readImage(id, { ownerHash: A })).bytes, jpeg('1'));
    assert.equal(m.blobs.size, 1);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, jpeg('1').length);
    assert.deepEqual((await m.service.get(A, again.id) as any).config, config(id));
});

test('ảnh bị dọn trong lúc file đang ghi: không để sót file, khách tải lại được', async () => {
    for (const cleanFirst of [true, false]) {
        const m = memory();
        const slow = gate();
        m.files.beforePut = () => slow.passed;
        const uploading = m.service.uploadImage(A, IP, jpeg('1'));
        await new Promise(resolve => setTimeout(resolve, 20));
        if (cleanFirst) m.files.failDelete = false; else m.files.failDelete = true;
        m.clock.now += 2 * DAY;
        await m.service.cleanup();
        slow.open();
        await assert.rejects(uploading, code('try_again'));
        m.files.failDelete = false; m.files.beforePut = undefined;
        m.clock.now += 2 * DAY;
        await m.service.cleanup();
        assert.equal(m.blobs.size, 0);
        assert.equal(m.col('saved_design_deletions').size, 0);
        assert.equal(m.col('saved_design_owners').get(A).imageBytes, 0);
        const { id } = await m.service.uploadImage(A, IP, jpeg('1'));
        await m.service.save(A, IP, input(1, id));
    }
});

test('file ghi trễ đúng lúc lệnh xoá cũ sắp báo xong: phiếu chờ xoá không bị bỏ nhầm', async () => {
    const m = memory();
    const put = gate(), reply = gate();
    m.files.beforePut = () => put.passed;
    const uploading = m.service.uploadImage(A, IP, jpeg('1'));
    await new Promise(resolve => setTimeout(resolve, 20));
    m.clock.now += 2 * DAY;
    m.files.afterDelete = () => reply.passed; // Storage đã xoá nhưng trả lời chậm
    const cleaning = m.service.cleanup();
    await new Promise(resolve => setTimeout(resolve, 20));
    m.files.failDelete = true;
    put.open(); // file ghi vào sau khi đã xoá
    await assert.rejects(uploading, code('try_again'));
    reply.open();
    await cleaning;
    assert.equal(m.blobs.size, 1);
    assert.equal(m.col('saved_design_deletions').size, 1);
    m.files.failDelete = false; m.files.afterDelete = undefined;
    m.clock.now += 2 * DAY;
    await m.service.cleanup();
    assert.equal(m.blobs.size, 0);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, 0);
});

test('nhiều lượt tải cùng một ảnh cùng lúc: một ảnh, một lần tính dung lượng', async () => {
    const m = memory();
    const ids = await Promise.all([1, 2, 3, 4].map(() => m.service.uploadImage(A, IP, jpeg('1'))));
    assert.equal(new Set(ids.map(item => item.id)).size, 1);
    assert.equal(m.blobs.size, 1);
    assert.equal(m.col('saved_design_owners').get(A).imageBytes, jpeg('1').length);
});

test('ảnh khách kiểu cũ có link công khai: bị chặn khi lưu, chép thành ảnh riêng thì lưu được', async () => {
    const m = memory();
    m.publicUploads.set(PERSONAL, jpeg('9'));
    const old = { ...config(), background: { type: 'upload', value: PERSONAL }, draggableItems: [{ id: 1, partId: STICKER }] };
    await assert.rejects(m.service.save(A, IP, { ...input(1), config: old }), error => code('foreign_url')(error) && assert.deepEqual((error as ApiError).details, { urls: [PERSONAL] }) === undefined);
    const { id } = await m.service.importImage(A, IP, PERSONAL);
    const saved = await m.service.save(A, IP, { ...input(1), previewUrl: CATALOG, config: { ...old, background: { type: 'upload', value: `saved-image:${id}` } } });
    assert.equal(saved.previewUrl, CATALOG);
    assert.ok(!m.col('saved_designs').get(saved.id).configJson.includes('anh-khach'));
    assert.match(m.col('saved_designs').get(saved.id).configJson, /sticker\.png/); // ảnh danh mục giữ nguyên
    await assert.rejects(m.service.importImage(A, IP, link('khong-co.jpg')), code('image_gone'));
    await assert.rejects(m.service.importImage(A, IP, 'https://evil.example/a.jpg'), code('external_image'));
});

test('địa chỉ trang ngoài hoặc link cá nhân không lọt vào mẫu ở bất kỳ chỗ nào hiện được ảnh', async () => {
    const m = memory();
    const bad = ['https://evil.example/p.gif', 'HTTPS://evil.example/p', '//evil.example/p.gif', 'ht\ntps://evil.example/p', ' \u200bhttps://evil.example', '/\\evil.example/p', 'http:evil.example/p', '/api/anything?x=1', 'red url(https://evil.example/p)', PERSONAL, CATALOG.replace('mau.jpg?', 'mau.jpg?x=1&')];
    for (const url of bad) for (const change of [
        { background: { type: 'color', value: url } },
        { draggableItems: [{ id: 1, partId: 'ac1', frameUrl: url }] },
        { characters: [{ id: 1, shirt: { id: 's', imageUrl: url } }] },
        { characters: [{ id: 1, selectedShirtColor: { hex: '#fff', imageUrl: url } }] },
        { shapes: [{ id: 1, fillColor: url }] },
        { formFields: [{ id: 'anh', type: 'image' }], customFormData: { anh: url } },
        { customFormData: { laNhuNao: url } },
    ]) await assert.rejects(m.service.save(A, IP, { ...input(1), config: { ...config(), ...change } }), code('foreign_url'), `${url} ${JSON.stringify(change)}`);
    // Ảnh xem trước lạ thì bỏ, không chặn khách lưu
    const saved = await m.service.save(A, IP, { ...input(1), previewUrl: 'https://evil.example/p.gif', config: { ...config(), previewImageUrl: PERSONAL } });
    const stored = m.col('saved_designs').get(saved.id);
    assert.equal(stored.previewUrl, '');
    assert.doesNotMatch(stored.configJson, /https?:/);
});

test('khách vẫn gõ được link trong phần chữ, trừ link kho ảnh', async () => {
    const m = memory();
    const withText = (content: string) => ({ ...config(), texts: [{ id: 1, content }], formFields: [{ id: 'nhac', type: 'text' }], customFormData: { nhac: content } });
    await m.service.save(A, IP, { ...input(1), config: withText('Nghe tại https://open.spotify.com/track/1 nha // 14/2') });
    await assert.rejects(m.service.save(A, IP, { ...input(2), config: withText(`xem ${PERSONAL}`) }), code('link_in_text'));
    for (const plain of ['Tóc nam: ngắn', '23x23cm', '#fff', 'Size: L', '14/2/2027', '/src/assets/images/a.jpg']) assert.equal(isUrlLike(plain), false, plain);
});

test('chỉ nhận link đúng kho ảnh của shop', () => {
    assert.deepEqual(parsePublicUpload(PERSONAL, BUCKET), { path: 'uploads/temp/anh-khach.jpg', token: 't-anh-khach.jpg' });
    const base = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/`;
    for (const url of ['x', PERSONAL.replace('https', 'http'), PERSONAL.replace(BUCKET, 'other.app'), PERSONAL.replace('.com', '.com.evil.example'), PERSONAL.replace('https://', 'https://a@'), `${base}saved-designs%2F${A}%2Fx?alt=media`, `${base}uploads%2F..%2Fsaved-designs%2Fx`, `${base}uploads%2F%ZZ`]) assert.equal(parsePublicUpload(url, BUCKET), null, url);
});

test('danh mục: thấy mẫu mới thêm, không bị ép đọc lại liên tục', async () => {
    let now = 0, reads = 0; const docs: object[] = [{ a: CATALOG }];
    const find = createCatalog(async () => { reads++; return docs; }, () => now);
    await Promise.all([find([CATALOG]), find([CATALOG])]);
    for (let i = 0; i < 20; i++) assert.equal((await find([PERSONAL])).size, 0);
    assert.equal(reads, 1);
    docs.push({ b: STICKER }); now += 6 * 60000;
    assert.equal((await find([STICKER])).size, 1);
    assert.equal(reads, 2);
});

test('mẫu lưu bằng bản cũ chưa kiểm tra địa chỉ thì shop không xem được cho tới khi khách lưu lại', async () => {
    const m = memory();
    const saved = await m.service.save(A, IP, input(1));
    await m.service.setShared(A, saved.id, true, true);
    delete m.col('saved_designs').get(saved.id).schema;
    await assert.rejects(m.service.staffGet(saved.id), code('not_found'));
    assert.equal((await m.service.staffList({})).designs.length, 0);
    await m.service.save(A, IP, { ...input(1), id: saved.id, revision: 1 });
    assert.equal((await m.service.staffList({})).designs.length, 1);
});

test('bản xem thử trên Vercel không bao giờ dùng Firebase thật', async () => {
    const { connectFirebase } = await import('../server/savedDesigns/firebase');
    const before = { ...process.env };
    const production = JSON.stringify({ project_id: 'the-luvin', client_email: 'a@b', private_key: 'x' });
    try {
        process.env.VERCEL_ENV = 'preview';
        process.env.FIREBASE_SERVICE_ACCOUNT_JSON = production;
        assert.throws(connectFirebase, code('preview_not_configured'));
        process.env.SAVED_DESIGNS_TEST_SERVICE_ACCOUNT_JSON = production;
        process.env.SAVED_DESIGNS_TEST_BUCKET = 'test.firebasestorage.app';
        assert.throws(connectFirebase, code('preview_not_configured'));
        process.env.SAVED_DESIGNS_TEST_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: 'luvin-test' });
        process.env.SAVED_DESIGNS_TEST_BUCKET = BUCKET;
        assert.throws(connectFirebase, code('preview_not_configured'));
    } finally {
        process.env = before;
    }
});

test('mã mẫu gõ kiểu nào cũng nhận', () => {
    for (const v of ['LV-ABCD2345', 'lv abcd2345', ' abcd2345 ', 'LVABCD2345']) assert.equal(normalizeCode(v), 'LV-ABCD2345');
    assert.equal(normalizeCode('abc'), '');
});

const call = async (handler: any, method: string, query: object, { body, cookie, origin = 'https://theluvin.vn', token }: any = {}) => {
    const res: any = { headers: {}, setHeader(k: string, v: string) { this.headers[k] = v; }, status(s: number) { this.code = s; return this; }, json(v: any) { this.body = v; return this; }, send(v: any) { this.body = v; return this; } };
    await handler({ method, query, body, headers: { host: 'theluvin.vn', 'x-forwarded-proto': 'https', origin, cookie, authorization: token && `Bearer ${token}` } }, res);
    return res;
};

test('http: cookie riêng tư, chặn trang khác, chặn người không phải nhân viên', async () => {
    const m = memory();
    const handler = createSavedDesignHandler(() => ({ service: m.service, verifyStaff: async t => { if (t !== 'staff') throw new ApiError(403, 'staff_only', ''); return 'nv@x'; } }));
    const session = await call(handler, 'POST', { action: 'session' });
    assert.match(session.headers['Set-Cookie'], /^luvin_designs=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/);
    const cookie = session.headers['Set-Cookie'].split(';')[0];
    assert.equal((await call(handler, 'POST', { action: 'save' }, { body: input(1) })).code, 401);
    assert.equal((await call(handler, 'POST', { action: 'save' }, { body: input(1), cookie, origin: 'https://evil.example' })).code, 403);
    assert.equal((await call(handler, 'POST', { action: 'save' }, { body: input(1), cookie, origin: '' })).code, 403);
    const saved = (await call(handler, 'POST', { action: 'save' }, { body: input(1), cookie })).body.design;
    assert.ok(!JSON.stringify(saved).includes('ownerHash'));
    assert.equal((await call(handler, 'GET', { action: 'get', id: saved.id })).code, 401);
    assert.equal((await call(handler, 'GET', { action: 'list' })).body.designs.length, 0);
    for (const action of ['staff-list', 'staff-get', 'staff-image']) assert.equal((await call(handler, 'GET', { action, id: saved.id }, { cookie })).code, 403);
    assert.equal((await call(handler, 'GET', { action: 'staff-get', id: saved.id }, { token: 'staff' })).code, 404);
    assert.equal((await call(handler, 'POST', { action: 'staff-update', id: saved.id }, { token: 'staff', body: { status: 'Đã chốt' } })).code, 404);
});

test('phần lưu mẫu không động tới đơn hàng, tồn kho, thanh toán', () => {
    const dir = path.resolve(import.meta.dirname, '../server/savedDesigns');
    const source = [...fs.readdirSync(dir).map(f => path.join(dir, f)), path.resolve(dir, '../../api/saved-designs.ts')].map(f => fs.readFileSync(f, 'utf8')).join('\n');
    const collections = [...source.matchAll(/collection\('([^']+)'\)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(collections)].sort(), ['config', 'saved_designs']);
    assert.doesNotMatch(source, /collection\(name\)\.(doc|add)/); // danh mục chỉ được đọc
    assert.doesNotMatch(source, /orderService|'orders'|'stats'|purchaseCount|payment/i);
});
