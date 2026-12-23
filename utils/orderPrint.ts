import type { Order, FrameOption } from '../types';
import { FRAME_OPTIONS } from '../constants';
import { formatCurrency } from './pricing';
import { escapeHtml } from './helpers';

export const renderOrderPrintHtml = (selectedOrder: Order, frames: FrameOption[] = []): string => {
        const legoQuantity = selectedOrder.items
            .filter(item => (item.productLine || 'lego') === 'lego')
            .reduce((sum, item) => sum + (item.quantity || 1), 0);
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Phiếu Giao Hàng - ${escapeHtml(selectedOrder.id)}</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; color: #000; font-size: 14px; line-height: 1.4; }
                    .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
                    .title { font-size: 24px; font-weight: bold; margin: 0; }
                    .subtitle { font-size: 14px; margin-top: 5px; }
                    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
                    .box { border: 1px solid #000; padding: 15px; border-radius: 4px; }
                    .box-title { font-weight: bold; text-transform: uppercase; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; display: block; font-size: 12px; }
                    .item-table { w-full; width: 100%; border-collapse: collapse; margin-top: 20px; }
                    .item-table th, .item-table td { border: 1px solid #000; padding: 8px; text-align: left; }
                    .item-table th { background: #f0f0f0; }
                    .footer { margin-top: 40px; text-align: center; font-size: 12px; font-style: italic; }
                    @media print { @page { margin: 0.5cm; } body { -webkit-print-color-adjust: exact; } }
                </style>
            </head>
            <body>
                <div class="header"><h1 class="title">THE LUVIN - PHIẾU GIAO HÀNG</h1><p class="subtitle">Hotline: 0968 432 043 - 0345 126 019 - Facebook: The Luvin</p></div>
                <div class="info-grid">
                    <div class="box"><span class="box-title">Người nhận</span><p><strong>${escapeHtml(selectedOrder.customer.name)}</strong></p><p>${escapeHtml(selectedOrder.customer.phone)}</p><p>${escapeHtml(selectedOrder.customer.address)}</p><p style="margin-top: 5px; font-style: italic;">Ghi chú: ${escapeHtml(selectedOrder.delivery.notes || 'Không')}</p></div>
                    <div class="box"><span class="box-title">Thông tin đơn hàng</span><p>Mã đơn: <strong>${escapeHtml(selectedOrder.id)}</strong></p><p>Ngày đặt: ${new Date(selectedOrder.createdAt).toLocaleDateString('vi-VN')}</p><p>Thanh toán: ${selectedOrder.payment.method === 'deposit' ? 'Chuyển khoản cọc' : 'Chuyển khoản toàn bộ'}</p><p>Thu hộ (COD): <strong>${formatCurrency(selectedOrder.totalPrice - (selectedOrder.amountPaid || 0), 'admin')}</strong></p>${selectedOrder.discountAmount ? `<p>Giảm giá: -${formatCurrency(selectedOrder.discountAmount, 'admin')}</p>` : ''}${selectedOrder.trackingCode ? `<p>Mã vận đơn: <strong>${escapeHtml(selectedOrder.trackingCode)}</strong></p>` : ''}</div>
                </div>
                <table class="item-table">
                    <thead><tr><th>STT</th><th>Tên sản phẩm</th><th>Chi tiết</th><th>SL</th></tr></thead>
                    <tbody>
                        ${selectedOrder.items.map((item, idx) => {
                            const frame = frames.find(f => f.id === item.frameId) || FRAME_OPTIONS.find(f => f.id === item.frameId);
                            const frameName = frame ? frame.name : item.frameId;
                            const isGallery = item.productLine === 'gallery' || item.isMuseumStyle || item.frameId === 'gallery-1520' || (typeof item.frameId === 'string' && item.frameId.toLowerCase().includes('gallery')) || (frame && 'isMuseumStyle' in frame && frame.isMuseumStyle);
                            const assemblyInfo = (isGallery && item.galleryOptions?.assembly === 'pre-assembled') ? ' [HOÀN THIỆN]' : (isGallery && item.galleryOptions?.assembly ? ' [TỰ LẮP]' : '');
                            let galleryParts = [];
                            if (isGallery && item.galleryOptions?.photoFrameCount) galleryParts.push(`${escapeHtml(item.galleryOptions.photoFrameCount)} khung`);
                            if (isGallery && item.galleryOptions?.lightCount) galleryParts.push(`${escapeHtml(item.galleryOptions.lightCount)} đèn`);
                            
                            const galleryInfo = (isGallery && item.galleryOptions && (galleryParts.length > 0 || assemblyInfo)) ? ` <span style="background: #fdf2f8; color: #db2777; padding: 2px 6px; border-radius: 4px; font-weight: bold; font-size: 10px;">${galleryParts.join(', ')}${assemblyInfo}</span>` : '';
                             return `<tr><td style="text-align: center">${idx + 1}</td><td><strong>${isGallery ? 'Khung Gallery' : 'Khung LEGO'} ${escapeHtml(frameName)}</strong>${galleryInfo}</td><td style="font-size: 12px;">${(Array.isArray(item.characters) ? item.characters : []).map((char, cIdx) => `<div>NV${cIdx + 1}: ${escapeHtml(char.hair?.name || '-')}, ${escapeHtml(char.face?.name || '-')}, ${escapeHtml(char.shirt?.name || '-')}, ${escapeHtml(char.pants?.name || '-')}</div>`).join('')}${(Array.isArray(item.draggableItems) ? item.draggableItems : []).length > 0 ? `<div style="margin-top: 4px; color: #555;">+ ${(Array.isArray(item.draggableItems) ? item.draggableItems : []).length} phụ kiện/thú cưng</div>` : ''}</td><td style="text-align: center">${escapeHtml(item.quantity || 1)}</td></tr>`;
                        }).join('')}
                        ${selectedOrder.addGiftBox ? `<tr><td style="text-align: center">${selectedOrder.items.length + 1}</td><td>Hộp quà cao cấp</td><td>Thiệp + Rơm + Nơ</td><td style="text-align: center">${escapeHtml(selectedOrder.items.reduce((sum, item) => sum + (item.quantity || 1), 0))}</td></tr>` : ''}
                        ${selectedOrder.addLight && legoQuantity > 0 ? `<tr><td style="text-align: center">${selectedOrder.items.length + (selectedOrder.addGiftBox ? 2 : 1)}</td><td>Đèn Spotlight</td><td>Đèn Led chiếu sáng</td><td style="text-align: center">${escapeHtml(legoQuantity)}</td></tr>` : ''}
                        ${selectedOrder.addPolaroid ? `<tr><td style="text-align: center">${selectedOrder.items.length + (selectedOrder.addGiftBox ? 2 : 1) + (selectedOrder.addLight ? 1 : 0)}</td><td>In ảnh Polaroid</td><td>Định dạng dọc - ${escapeHtml(selectedOrder.addPolaroid)} ảnh</td><td style="text-align: center">1</td></tr>` : ''}
                    </tbody>
                </table>
                <div class="footer"><p>Cảm ơn quý khách đã tin tưởng The Luvin!</p><p>Vui lòng quay video khi mở hàng để được hỗ trợ đổi trả tốt nhất.</p></div>
            </body>
            </html>
        `;
};
