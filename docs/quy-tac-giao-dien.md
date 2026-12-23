# Quy tắc giao diện The Luvin

Rút từ giao diện gốc của web (bản 3870a59). Áp dụng cho mọi trang khách nhìn thấy; trang admin và trang chọn mẫu theo mã (`QuickSelectionPage`) có giao diện riêng, không áp dụng.

Khi sửa hay thêm giao diện: làm theo file này trước. Thấy chỗ nào cần khác đi thì hỏi chủ shop, sửa file này, rồi mới sửa code.

## 1. Phong cách chung

Dễ thương, mềm, có màu: hồng Luvin, góc bo lớn, thẻ trắng đổ bóng nhẹ, tiêu đề in hoa đậm. Không làm tối giản kiểu trắng đen, không bỏ màu và bóng để "cho gọn".

## 2. Màu và ý nghĩa

Mỗi màu chỉ mang một nghĩa.

| Màu | Dùng cho | Class |
|---|---|---|
| Hồng Luvin `#efa3b5` | Đang chọn, bước hiện tại, tổng tiền, nút đi tiếp trong studio, nút Lưu mẫu | `bg-luvin-pink`, `text-luvin-pink`, `border-luvin-pink` |
| Hồng đậm `#b8566d` | Giá cỡ nhỏ, chữ hồng cần đọc rõ | `text-luvin-rose` |
| Tối `gray-900` | Nút hành động chính ngoài studio: Chọn mẫu này, Bắt đầu thiết kế, Tra cứu, Chỉnh mẫu | `bg-gray-900 text-white` |
| Xanh dương | Tư vấn qua Zalo, ghi chú | `bg-blue-600 text-white` hoặc `bg-blue-50 text-blue-600` |
| Xanh lá | Thêm, miễn phí, freeship | `bg-green-500 text-white`, `text-green-600` |
| Tím | Ngẫu nhiên | `bg-purple-100 text-purple-700` |
| Đỏ | Xoá, giảm giá, hết hàng | `text-red-500`, `bg-red-500` |

## 3. Chữ

- Một font: Montserrat. Chữ thường nét 500, nhấn 700.
- Tiêu đề trang: `font-heading font-bold`, từ `text-2xl` trở lên, viết thường, có thể có một chữ hồng nghiêng.
- Tiêu đề khối: đậm, in hoa, `tracking-tight`, cỡ `text-sm` tới `text-base`.
- Nhãn nhỏ trong khung mẫu: in hoa, có chấm hồng phía trước.
- Nhỏ nhất 11px. Riêng huy hiệu (SALE, Đang hot) được 10px.

## 4. Góc bo

| Cấp | Dùng cho | Class |
|---|---|---|
| Tròn hẳn | Tab, bộ lọc, bước, nút trang chủ, ô màu | `rounded-full` |
| Vừa | Nút, ô nhập, ô chọn món | `rounded-xl` |
| Lớn | Thẻ nội dung | `rounded-2xl` |
| Rất lớn | Thẻ mẫu, khung mẫu | `rounded-3xl`, `rounded-[2.5rem]` |

`rounded-lg` chỉ dùng cho nút vuông nhỏ và huy hiệu.

## 5. Nút

- Nút chính: nền đặc, chữ đậm, có bóng (`shadow-md` hoặc `shadow-lg`). Mỗi màn hình một nút chính.
- Nút phụ: nền trắng, viền xám, chữ đậm.
- Nút công cụ vuông: nền trắng, viền, bóng nhẹ, màu biểu tượng theo bảng màu.
- Bấm được thì cao ít nhất 36px; nút cuối trang ít nhất 44px.

## 6. Trạng thái đang chọn

- Tab và bộ lọc: nền hồng, chữ trắng, bóng nhẹ. Chưa chọn: nền xám nhạt.
- Ô kích thước, món đồ, kiểu in: viền hồng, nền hồng nhạt. Chưa chọn: viền xám, nền trắng.
- Ô màu: viền hồng quanh ô.

## 7. Thẻ

- Nền trắng, viền xám nhạt, `shadow-sm`. Không lồng quá hai lớp viền.
- Thẻ mẫu ngoài danh mục theo kiểu A chủ shop đã chọn: tên, số nhân vật và charm, giá, nút Chọn mẫu này, nút Zalo tròn trên góc ảnh. Không thêm dòng khác.

## 8. Cách hoạt động

- "Chỉnh mẫu" trong khung mẫu: chỉnh ngay tại đó, mở phần tuỳ chỉnh và cuộn tới. Không chuyển sang studio.
- Studio chỉ mở từ menu "Studio Thiết kế" và nút "Bắt đầu thiết kế".
- Studio trên điện thoại: khung xem trước luôn nằm trong tầm mắt khi chọn đồ.
- Thanh công cụ không che thiết kế. Hoàn tác theo từng thao tác.
- "Lưu mẫu": bấm là lưu thẳng lên web, hiện thông báo ngắn "Đã lưu mẫu thành công" kèm nút xem mẫu đã lưu. Không mở cửa sổ, không hỏi thêm, không bắt chép mã, không mở Zalo. Thông báo có câu "Chỉ lưu bản thiết kế, chưa phải đơn hàng".
- Nhờ tư vấn là việc riêng ở trang Mẫu đã lưu: khách tích đồng ý thì shop mới xem được mẫu trong admin.
- Web không tự gửi tin nhắn. Tin chép sẵn cho Zalo phải ngắn: tên mẫu, giá, ảnh; không liệt kê cấu hình.

## 9. Kiểm tra trước khi đẩy lên

- `npm test` (có phép thử cho cỡ chữ và góc bo trong file này).
- Xem ở 320, 390 và 1400px: không tràn ngang, chữ trong nút không bị cắt.
- Đặt cạnh ảnh giao diện gốc: nhìn vào vẫn phải nhận ra cùng một web.
