import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '../../config/firebase';
import FramePreview from '../FramePreview';
import { CONSULT_STATUSES, listConsultDesigns, openConsultDesign, SavedDesignError, updateConsultDesign, type ConsultDesign } from '../../services/savedDesignService';
import type { CollectionTemplate, FrameConfig, FrameOption, LegoPart } from '../../types';
import { calculatePrice, formatCurrency } from '../../utils/pricing';

const nothing = () => {};
const time = (value: number) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const day = (value: string, end = false) => value ? String(new Date(`${value}T00:00:00`).getTime() + (end ? 24 * 60 * 60 * 1000 : 0)) : '';
const token = async (fresh = false) => {
    if (!auth.currentUser) throw new SavedDesignError('staff_login', 'Bạn đăng nhập lại nhé.');
    return auth.currentUser.getIdToken(fresh);
};
const position = (item: { x: number; y: number }) => `(${Math.round(item.x)}, ${Math.round(item.y)})`;
const STATUS_STYLE: Record<string, string> = {
    'Cần tư vấn': 'bg-red-50 text-red-600', 'Đang tư vấn': 'bg-blue-50 text-blue-600', 'Đã chốt': 'bg-green-50 text-green-700', 'Đã đóng': 'bg-gray-100 text-gray-500',
};

interface AdminSavedDesignsProps { products: LegoPart[]; frames: FrameOption[]; templates: CollectionTemplate[] }
type Opened = Awaited<ReturnType<typeof openConsultDesign>>;

const Detail: React.FC<AdminSavedDesignsProps & { opened: Opened; onChange: (design: ConsultDesign) => void; onError: (error: unknown) => void; onClose: () => void }> = ({ opened, products, frames, templates, onChange, onError, onClose }) => {
    const { design, config, imageUrls } = opened;
    const [staffNote, setStaffNote] = useState(design.staffNote);
    const [busy, setBusy] = useState(false);
    const allParts = useMemo(() => Object.fromEntries(products.map(part => [part.id, part])) as Record<string, LegoPart>, [products]);
    const { totalPrice, priceBreakdown } = useMemo(() => calculatePrice(config, allParts, frames, templates, design.templateId), [config, allParts, frames, templates]);

    const update = async (change: { status?: string; staffNote?: string }) => {
        setBusy(true);
        try { onChange(await updateConsultDesign(await token(), design.id, change)); } catch (error) { onError(error); } finally { setBusy(false); }
    };

    return (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-bold select-all">{design.code}</h3>
                <select aria-label="Trạng thái" value={design.status} disabled={busy} onChange={e => update({ status: e.target.value })} className="p-2 border border-gray-300 rounded-lg text-sm font-bold">
                    {CONSULT_STATUSES.map(status => <option key={status}>{status}</option>)}
                </select>
                <button onClick={onClose} className="ml-auto px-3 py-2 text-sm font-bold text-gray-500 hover:text-gray-900">Đóng</button>
            </div>
            <p className="text-xs text-gray-500">Mẫu khách lưu để tư vấn, chưa phải đơn hàng. Khách chốt thì tạo đơn ở tab Đơn hàng như bình thường.</p>

            <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2 gap-6">
                <div className="space-y-3">
                    <div className="bg-gray-100 rounded-xl p-3 flex justify-center overflow-hidden">
                        <FramePreview config={config} frames={frames} allParts={allParts} containerWidth={300} isInteractive={false} showToolbar={false} selectedItemId={null} setSelectedItemId={nothing} setIsEditingText={nothing} onItemTransform={nothing} onItemRemove={nothing} onTextUpdate={nothing} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {design.previewUrl && <a href={design.previewUrl} target="_blank" rel="noopener noreferrer" className="text-center text-[11px] text-gray-500"><img src={design.previewUrl} alt="Ảnh mẫu gốc" className="w-20 h-20 object-cover rounded-lg border" />Mẫu gốc</a>}
                        {imageUrls.map((url, index) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-center text-[11px] text-gray-500"><img src={url} alt={`Ảnh khách ${index + 1}`} className="w-20 h-20 object-cover rounded-lg border" />Ảnh khách {index + 1}</a>)}
                    </div>
                </div>

                <div className="space-y-4 text-sm">
                    <dl className="grid grid-cols-[110px_1fr] gap-y-1">
                        <dt className="text-gray-500">Mẫu gốc</dt><dd className="font-bold">{design.templateName}</dd>
                        <dt className="text-gray-500">Khung</dt><dd>{frames.find(frame => frame.id === config.frameId)?.name || config.frameId}{config.isRotated ? ', xoay ngang' : ''}{config.frameColor ? `, màu ${config.frameColor}` : ''}</dd>
                        {config.selectedConceptName && <><dt className="text-gray-500">Kiểu</dt><dd>{config.selectedConceptName}</dd></>}
                        <dt className="text-gray-500">Khách gửi</dt><dd>{time(design.sharedAt)}</dd>
                        <dt className="text-gray-500">Sửa lần cuối</dt><dd>{time(design.updatedAt)}</dd>
                    </dl>
                    {design.note && <div className="p-3 bg-blue-50 rounded-xl"><b>Khách nhắn:</b> <span className="whitespace-pre-wrap">{design.note}</span></div>}
                    <div>
                        <h4 className="font-bold mb-1">Khách đã chọn</h4>
                        <ul className="divide-y divide-gray-100">
                            {priceBreakdown.map((item, index) => <li key={index} className="py-1 flex justify-between gap-3"><span>{item.label}</span><span className="whitespace-nowrap">{formatCurrency(item.value)}</span></li>)}
                        </ul>
                        <p className="pt-2 mt-1 border-t border-gray-200 flex justify-between font-bold"><span>Tạm tính</span><span>{formatCurrency(totalPrice)}</span></p>
                    </div>
                    {config.texts?.length > 0 && <div><h4 className="font-bold mb-1">Chữ</h4>{config.texts.map(item => <p key={item.id}>“{item.content}” <span className="text-gray-500">{item.font}, cỡ {item.size}, {item.color}, vị trí {position(item)}</span></p>)}</div>}
                    {config.customFormData && Object.keys(config.customFormData).length > 0 && <div><h4 className="font-bold mb-1">Thông tin khách điền</h4>{Object.entries(config.customFormData).map(([key, value]) => <p key={key}><span className="text-gray-500">{config.formFields?.find(field => field.id === key)?.label || key}:</span> {/^(blob|https?):/.test(String(value)) ? 'xem ảnh' : String(value)}</p>)}</div>}
                    {config.draggableItems?.length > 0 && <details><summary className="font-bold cursor-pointer">Vị trí phụ kiện ({config.draggableItems.length})</summary>{config.draggableItems.map(item => <p key={item.id}>{allParts[item.partId]?.name || 'Ảnh khách dán'}{item.selectedColor?.name ? `, ${item.selectedColor.name}` : ''} <span className="text-gray-500">{position(item)}</span></p>)}</details>}
                    <div className="space-y-2">
                        <label className="font-bold block" htmlFor="staff-note">Ghi chú của shop (khách không thấy)</label>
                        <textarea id="staff-note" value={staffNote} onChange={e => setStaffNote(e.target.value)} maxLength={2000} rows={3} className="w-full p-3 border border-gray-300 rounded-lg" />
                        <button disabled={busy || staffNote === design.staffNote} onClick={() => update({ staffNote })} className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-bold disabled:opacity-40">Lưu ghi chú</button>
                        {design.statusBy && <p className="text-xs text-gray-500">{design.statusBy} cập nhật {time(design.statusAt!)}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const AdminSavedDesigns: React.FC<AdminSavedDesignsProps> = props => {
    const [filter, setFilter] = useState({ code: '', status: '', from: '', to: '' });
    const [designs, setDesigns] = useState<ConsultDesign[]>([]);
    const [next, setNext] = useState<number | null>(null);
    const [opened, setOpened] = useState<Opened | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<{ code: string; message: string } | null>(null);
    const [mailSent, setMailSent] = useState(false);
    const listRequest = useRef(0);
    const openRequest = useRef(0);

    const fail = (e: unknown) => {
        console.error(e);
        setError(e instanceof SavedDesignError ? e : { code: 'unknown', message: 'Có lỗi, bạn thử lại nhé.' });
    };

    const load = async (before?: number, freshToken = false) => {
        const request = ++listRequest.current;
        setLoading(true);
        setError(null);
        try {
            const params = Object.fromEntries(Object.entries({
                code: filter.code.trim(), status: filter.status, from: day(filter.from), to: day(filter.to, true), before: before ? String(before) : '',
            }).filter(([, value]) => value));
            const result = await listConsultDesigns(await token(freshToken), params);
            if (request !== listRequest.current) return;
            setDesigns(list => before ? [...list, ...result.designs] : result.designs);
            setNext(result.next);
        } catch (e) {
            if (request === listRequest.current) { if (!before) setDesigns([]); fail(e); }
        } finally {
            if (request === listRequest.current) setLoading(false);
        }
    };
    useEffect(() => { load(); }, [filter.status, filter.from, filter.to]);

    // Đóng hoặc mở mẫu khác thì bỏ ngay ảnh của mẫu cũ khỏi bộ nhớ
    useEffect(() => () => { opened?.imageUrls.forEach(url => URL.revokeObjectURL(url)); }, [opened?.imageUrls]);

    const open = async (id: string) => {
        const request = ++openRequest.current;
        setError(null);
        try {
            const result = await openConsultDesign(await token(), id);
            if (request === openRequest.current) setOpened(result);
            else result.imageUrls.forEach(url => URL.revokeObjectURL(url));
        } catch (e) {
            if (request === openRequest.current) fail(e);
        }
    };

    const changed = (design: ConsultDesign) => {
        setDesigns(list => list.map(item => item.id === design.id ? design : item));
        setOpened(current => current && current.design.id === design.id ? { ...current, design } : current);
    };

    const field = 'p-2 border border-gray-300 rounded-lg text-sm bg-white';
    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-2xl font-bold">Mẫu cần tư vấn</h2>
                <p className="text-sm text-gray-500">Chỉ gồm mẫu khách đã đồng ý cho shop xem. Mẫu chưa phải đơn hàng, không giữ hàng và không tính doanh thu.</p>
            </div>
            <form onSubmit={e => { e.preventDefault(); load(); }} className="flex flex-wrap items-end gap-2">
                <input aria-label="Mã mẫu" placeholder="Mã mẫu, vd LV-ABCD2345" value={filter.code} onChange={e => setFilter({ ...filter, code: e.target.value })} className={`${field} w-56`} />
                <button className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-bold">Tìm / tải lại</button>
                <select aria-label="Lọc trạng thái" value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })} className={field}>
                    <option value="">Mọi trạng thái</option>
                    {CONSULT_STATUSES.map(status => <option key={status}>{status}</option>)}
                </select>
                <label className="text-xs text-gray-500">Từ ngày<input type="date" value={filter.from} onChange={e => setFilter({ ...filter, from: e.target.value })} className={`${field} block`} /></label>
                <label className="text-xs text-gray-500">Đến ngày<input type="date" value={filter.to} onChange={e => setFilter({ ...filter, to: e.target.value })} className={`${field} block`} /></label>
            </form>

            {error && (
                <div role="alert" className="p-4 bg-red-50 text-red-700 rounded-xl text-sm space-y-2">
                    <p>{error.message}</p>
                    {error.code === 'email_unverified' && auth.currentUser && (
                        <div className="flex flex-wrap items-center gap-2">
                            <button disabled={mailSent} onClick={() => sendEmailVerification(auth.currentUser!).then(() => setMailSent(true)).catch(fail)} className="px-3 py-2 bg-white border border-red-200 rounded-lg font-bold disabled:opacity-60">{mailSent ? `Đã gửi tới ${auth.currentUser.email}` : 'Gửi email xác minh'}</button>
                            <button onClick={() => load(undefined, true)} className="px-3 py-2 bg-white border border-red-200 rounded-lg font-bold">Đã xác minh, tải lại</button>
                        </div>
                    )}
                </div>
            )}

            <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[340px_minmax(0,1fr)] gap-4 items-start">
                <div className={`space-y-2 ${opened ? 'hidden lg:block' : ''}`}>
                    {designs.map(design => (
                        <button key={design.id} onClick={() => open(design.id)} className={`w-full p-3 flex gap-3 text-left bg-white rounded-xl border shadow-sm ${opened?.design.id === design.id ? 'border-gray-900' : 'border-gray-200'}`}>
                            {design.previewUrl ? <img src={design.previewUrl} alt="" className="w-14 h-14 object-cover rounded-lg flex-shrink-0" /> : <span className="w-14 h-14 bg-gray-100 rounded-lg flex-shrink-0" />}
                            <span className="min-w-0 flex-1">
                                <span className="flex justify-between gap-2"><b>{design.code}</b><span className={`px-2 rounded-full text-[11px] leading-5 font-bold whitespace-nowrap ${STATUS_STYLE[design.status]}`}>{design.status}</span></span>
                                <span className="block text-sm truncate">{design.templateName}</span>
                                <span className="block text-xs text-gray-500">{time(design.sharedAt)}</span>
                            </span>
                        </button>
                    ))}
                    {loading && <p className="p-4 text-sm text-gray-500">Đang tải...</p>}
                    {!loading && !error && designs.length === 0 && <p className="p-4 bg-white rounded-xl border border-gray-200 text-sm text-gray-500">Không có mẫu nào.</p>}
                    {!loading && next !== null && <button onClick={() => load(next)} className="w-full py-2 bg-white border border-gray-300 rounded-lg text-sm font-bold">Xem thêm</button>}
                </div>
                {opened && <Detail key={opened.design.id} {...props} opened={opened} onChange={changed} onError={fail} onClose={() => { openRequest.current++; setOpened(null); }} />}
            </div>
        </div>
    );
};
