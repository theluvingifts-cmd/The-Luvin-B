/**
 * CÔNG TẮC MUA HÀNG TRÊN WEB. Mặc định TẮT: web chỉ là catalogue xem mẫu và liên hệ tư vấn.
 * Bật lại: đặt biến môi trường VITE_PURCHASING_ENABLED=true trên Vercel rồi build lại.
 * Không ảnh hưởng trang admin và các đơn hiện có.
 */
export const PURCHASING_ENABLED = (import.meta as any).env?.VITE_PURCHASING_ENABLED === 'true';

/** Zalo tư vấn đang dùng ở nút "Cần tư vấn mẫu này". */
export const CONSULT_ZALO_URL = 'https://zalo.me/0964393115';
