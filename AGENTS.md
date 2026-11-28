# AGENTS.md — The Luvin / Vietnam storefront

> Phạm vi: toàn bộ repository The-Luvin-B. Đọc trước khi phân tích, thiết kế, sửa code hoặc review PR. Đây là quy chuẩn cho agent phát triển sản phẩm, không phải nội dung hiển thị cho khách. Last reviewed: 2026-11-28.

## 1. Sứ mệnh và thứ tự ưu tiên
The Luvin là thương hiệu quà tặng cá nhân hoá, giúp khách biến câu chuyện và kỷ niệm riêng thành món quà thực sự có ý nghĩa. Website phải vừa có gu vừa bán được hàng: khách hiểu sản phẩm trong vài giây, nhìn thấy thành phẩm, tự cá nhân hoá, biết giá và đặt được hàng mà không phải chờ demo thủ công.
- Ưu tiên theo thứ tự: tính đúng và an toàn của đơn hàng/dữ liệu → trải nghiệm khách → tính đồng bộ thương hiệu → tốc độ và khả năng bảo trì → trang trí.
- Thiết kế như một thương hiệu quà tặng độc lập có chất lượng, không như dashboard SaaS, marketplace đại trà hoặc website mẫu do AI tạo.
- Tôn trọng nội dung, logic nghiệp vụ, tích hợp và dữ liệu đã có. Redesign không đồng nghĩa rewrite.
- Yêu cầu mới rõ ràng của chủ dự án được ưu tiên hơn tài liệu này. Nếu phát hiện quy tắc cũ mâu thuẫn với cấu hình đang chạy, ghi nhận và giữ nguyên hành vi hiện tại cho đến khi được duyệt.

## 2. Bản đồ code đã xác minh
React 19 + TypeScript + Vite, React Router, Motion, Lucide, Firebase Auth/Firestore/Storage, Express và API routes. Style hiện tại gồm Tailwind CDN và CSS variables trong index.html. Không giả định đã có Tailwind build pipeline hoặc Supabase.
- App.tsx: routing, draft, cart, global state, theme, store config, SEO, order orchestration.
- pages/HomePage.tsx, CollectionPage.tsx, CharacterCatalogPage.tsx: discovery, sản phẩm và mẫu.
- pages/BuilderPage.tsx, components/builder/Step1.tsx–Step4.tsx: studio, điều hướng bốn bước, giá, thiết kế và chia sẻ.
- components/FramePreview.tsx, components/shared/CharacterPreview.tsx: render khung, nhân vật, tọa độ, tương tác.
- pages/CartPage.tsx, components/CartPanel.tsx, pages/CheckoutPage.tsx, OrderConfirmationPage.tsx, OrderLookupPage.tsx: luồng giao dịch.
- pages/BusinessPage.tsx, CollaboratorPage.tsx, QuickSelectionPage.tsx, AboutPage.tsx, WarrantyPage.tsx: các luồng bổ sung.
- pages/AdminPage.tsx và components/admin/: dashboard, đơn, sản phẩm, kho, khách, thiết kế, theme/config, bảo mật, CTV, voucher, story editor.
- services/configService.ts: StoreConfig, theme, fonts, cache; constants.tsx: fallback; types.ts: contract dữ liệu; utils/pricing.ts: tính giá và tồn kho.
- services/orderService.ts, productService.ts, frameService.ts, templateService.ts, voucherService.ts, shareService.ts, analyticsService.ts, uploadService.ts và các service tích hợp: không sửa incidental.
- config/firebase.ts, firestore.rules, storage.rules, security_spec.md, EMAIL_SECURITY_SETUP.md, server.ts, api/, vercel.json: đọc khi đụng dữ liệu, auth, server hoặc deploy.
- src/contexts/LanguageContext.tsx, src/translations/index.ts: i18n hiện có. Không xóa tiếng Anh hoặc hardcode text thay cho key dịch đang dùng.
- package.json: npm run dev (tsx server.ts); npm run lint (tsc --noEmit); npm run build (vite build + esbuild server). Kiểm tra script mới nhất trước khi chạy.

## 3. Design direction — premium, warm, personal
Cảm giác: editorial/Pinterest có chọn lọc, hiện đại, trẻ, tinh tế, ấm, thân mật, đôi khi dí dỏm; cute vừa đủ, không sến. Sản phẩm và câu chuyện của khách là nhân vật chính.
- Palette định hướng (không ghi đè theme đã lưu): wine #862B33, beige #F4E8E5 hoặc #F4EEE8, text #3A2A28, nền sáng ấm, màu phụ nhẹ. Dùng CSS variables/theme hiện có làm nguồn chung; màu accent không phủ cả trang.
- Typography: tối đa 2 họ font chủ đạo cho UI (display có cá tính + sans dễ đọc tiếng Việt). Giữ font thương hiệu/Anniversary nơi đã được dùng chủ đích. Font chữ dùng trong tranh là dữ liệu riêng của studio, không giới hạn bởi quy tắc UI. Ưu tiên font có bản quyền phù hợp, đủ dấu tiếng Việt; đừng thay logo/font thương hiệu tùy tiện.
- Hierarchy: một thông điệp chính và một CTA chính cho từng vùng; tiêu đề có trọng lượng, đoạn mô tả ngắn, label dễ hiểu. Giá và lựa chọn luôn dễ đọc. Khoảng thở phải có chủ đích, không để trống quá nhiều khiến khách cuộn vô ích.
- System đề xuất: spacing 4/8/12/16/24/32/48/64; dùng token thay vì số rải rác. Radius thống nhất vừa phải; nút, thẻ, input có cùng visual language. Không bắt buộc mọi thứ bo tròn. Shadow mỏng, border tinh tế; tránh nhiều khung lồng nhau.
- Editorial imagery: dùng ảnh sản phẩm thật và crop phù hợp; ưu tiên ảnh cận chất liệu, chi tiết cá nhân hoá, tỷ lệ thật, bao bì và ngữ cảnh tặng quà. Không dùng ảnh stock hoặc placeholder như sản phẩm thật, không tự bịa feedback, số đơn, review, lượt mua hay nhãn khan hiếm.
- Copy: tiếng Việt tự nhiên, ngắn, rõ, có gu, không văn mẫu. Ví dụ định hướng: “Biến câu chuyện của bạn thành món quà chỉ riêng hai người có”, “Tự thiết kế món quà của bạn”, “Xem trước thiết kế”. Tránh lời sáo rỗng, emoji tràn lan, CTA giả, quảng cáo cường điệu.
- Không dùng gradient tím/xanh mặc định, glassmorphism hàng loạt, bóng nặng, glow, card/pill cho mọi thứ, icon trang trí vô nghĩa, animation phô trương, hero chung chung hoặc font khó đọc.
- Không lấy style app Us, Doi Khung hay storefront quốc tế áp nguyên sang storefront này.

## 4. UX research và tiêu chuẩn chất lượng
Trước khi redesign diện rộng: xem trang hiện tại ở mobile/desktop; đi hết hành trình khách; đọc trạng thái rỗng/loading/error/success; ghi lại các vấn đề cụ thể và ảnh before. Tham khảo 3–5 sản phẩm/thương hiệu thực tế có UX tốt, có khách dùng thật, tập trung vào pattern chứ không copy nhận diện, hình ảnh hoặc code. Khi cần dữ liệu hiện hành, kiểm chứng nguồn, URL và ngày truy cập. Ưu tiên một giải pháp rõ ràng thay vì thêm nhiều tính năng không có mục đích.
Mỗi đề xuất trả lời được: khách đang vướng ở đâu, thay đổi giải quyết gì, ảnh hưởng tới chuyển đổi/tốc độ/độ tin cậy ra sao, đo bằng gì. Không tuyên bố tăng chuyển đổi khi chưa có dữ liệu. Chủ dự án ưu tiên prompt mô tả vấn đề, kết quả mong muốn và ràng buộc, không áp đặt kỹ thuật vô ích. Agent tự chọn implementation phù hợp repo.

## 5. Homepage, navigation, collection
### Homepage
- First screen: khách biết bán gì, có gì cá nhân hoá, nhìn rõ sản phẩm thật, CTA vào studio và đường xem mẫu; thông điệp thương hiệu rõ ràng. Đừng để animation intro chặn việc mua.
- Thứ tự đề xuất để đánh giá: hero → khám phá dòng sản phẩm/dịp tặng → mẫu nổi bật → cách tự thiết kế → chi tiết tạo khác biệt → feedback xác thực → giải đáp/chính sách → CTA cuối. Dùng dữ liệu và section có sẵn; không tự bỏ phần cũ nếu chưa biết tác dụng.
- Tách rõ LEGO frame và Gallery; hiển thị đúng tên, ảnh, kích thước, giá từ hệ thống. Không dùng một visual sai loại sản phẩm.
- Khách chọn mẫu sẵn hoặc bắt đầu từ đầu đều thấy đường đi rõ ràng; tránh đưa khách về trang chủ giữa hành trình.
### Navigation
- Header gọn, logo đúng, menu mobile dễ dùng; cart count đúng, có đường tới tra cứu đơn và collection. Không xóa route cũ, deep link, referral hoặc redirect legacy.
- Trong builder ưu tiên không gian làm việc; có lối thoát/quay lại rõ, cảnh báo khi thực sự có dữ liệu chưa lưu; header/footer không cản preview và CTA.
### Collection
- Lọc/điều hướng theo dòng sản phẩm và dịp tặng nếu dữ liệu hỗ trợ; giữ filter khi back. Thẻ thống nhất tỷ lệ ảnh, tên và giá; badge chỉ dùng khi có dữ liệu thật.
- Chi tiết mẫu: giải thích phần đã có và phần khách có thể sửa; CTA cá nhân hoá mở đúng template, đúng size và đúng dữ liệu, không reset về mẫu trắng.
- Loading không làm card nhảy, lỗi ảnh có fallback trung thực, empty state có hướng tiếp tục.

## 6. Studio — nghiệp vụ bất biến khi chỉ làm UI
Studio phải hoạt động như công cụ sáng tạo mini, không phải form dài. Giữ preview tức thì, giá rõ, thao tác dễ hoàn tác và thiết kế không mất khi đổi bước.
### Bước 1 — Chọn khung
- Tôn trọng tất cả frame/product line, size, màu, tồn kho, giá từ admin. Fallback hiện có: 15×15, 14.8×21, 23×23 và Gallery 15×20 cm; không tự cắt bớt dòng mới.
- Hiện giá, kích thước thành phẩm, trạng thái chọn, lý do lựa chọn; mobile ưu tiên layout một cột khi cần.
### Bước 2 — Nền và trang trí
- Chọn nền, template, upload nền/ảnh, text có font/cỡ/màu/căn lề; giữ drag, rotate, resize, align, hình/shape, flip, lock, undo/redo nếu có; thiếu tính năng thì ghi backlog riêng.
- Admin template phải tương thích với studio khách; giữ các layer riêng, không flatten nội dung chỉnh sửa được. Không thay schema lưu nếu chỉ sửa UI.
### Bước 3 — Nhân vật
- Preview cập nhật ngay, chỉ rõ nhân vật đang sửa. Giữ thêm/xoá nhân vật theo giới hạn hiện hành, tóc/mũ/mặt/áo/quần/set/phụ kiện/thú cưng, màu áo và quần độc lập, trạng thái tồn.
- Logic set áo quần và lựa chọn rời không được cộng trùng. Set phải thể hiện đúng trên preview, summary và giá. Giữ filter theo productLine.
- Layer chuẩn về mặt ý đồ: chân → thân → tóc sau → đầu/mặt → tóc trước → phụ kiện; đối chiếu asset và renderer thật, tóc phải nằm trên mặt đúng cách; không ép tất cả asset vào một z-index mới.
- Kích thước vật lý, tỷ lệ nhân vật và nền phải theo FrameOption/asset dimensions; không kéo méo tóc, mặt, ảnh hoặc khung. Không đổi tọa độ dữ liệu để chữa lỗi responsive.
- Chữ ký THE LUVIN/watermark là dấu nhận diện thương hiệu cố định theo thiết kế hiện có; giữ trong preview đúng vị trí, không để UI hoặc layer đè bất hợp lý. Phân biệt watermark preview và chữ ký thành phẩm; không tự đưa watermark vào file in hoặc gỡ dấu thương hiệu.
### Bước 4 — Tổng hợp
- Xem lại thiết kế, lựa chọn, số lượng, phụ phí, giảm giá hợp lệ, giá tạm tính; sửa quay lại đúng bước mà không mất draft. Giữ chia sẻ thiết kế/CTV, lưu ảnh preview, export và thêm giỏ hàng.
### Interaction
- Desktop: preview ổn định bên trái, controls bên phải; mobile: preview ở đầu, dễ thu gọn/zoom nếu hợp lý, controls dưới, CTA quay lại/tiếp theo dễ chạm và không che canvas.
- Giữ cùng aspect ratio canvas khi resize, pinch/zoom nếu có, hỗ trợ touch drag mà không giật hoặc vô tình scroll. Không remount preview khi đổi tab/màu; preload ảnh cần thiết, tránh nháy ảnh/font.
- Giữ draft, undo/redo, selection, legacy link và các template đã lưu. Kiểm tra tải lại trang, back/forward và lỗi ảnh/mạng.
- Chú ý điểm cần chủ dự án xác nhận: hướng dẫn cũ A5 nền 12×17 cm nhưng constants.tsx hiện là 11.8×18 cm; không sửa kích thước in hoặc dữ liệu sản xuất dựa vào tài liệu cũ. Đọc frame config thật trước khi quyết định.

## 7. Cart, checkout, order — conversion và tính chính xác
- Dùng utils/pricing.ts và dữ liệu store/admin làm nguồn giá. Không hardcode giá vào card/CTA, không nhân đôi công thức; giữ giá động, giá sale/tier, số lượng, phụ kiện, voucher, tồn kho, shipping, loyalty, CTV.
- Không tự thay chính sách cọc, pre-order, free ship, khuyến mãi hoặc điều kiện cộng dồn. Các chính sách lịch sử có thể khác nhau; đọc logic đang dùng, test với dữ liệu hợp lệ, đưa khác biệt cho chủ dự án xác nhận.
- Cart phải có preview, lựa chọn, đơn giá, số lượng, chỉnh sửa/xoá và tổng tiền nhất quán; sửa mẫu không mất thông tin. Empty state có CTA về collection/studio.
- Checkout: ưu tiên form mobile rõ ràng, autofill phù hợp, địa chỉ, ngày nhận, ship thường/nhanh/bookship, add-ons, voucher, thanh toán theo chính sách thực. Hiện lỗi sát trường nhập và giữ dữ liệu khi lỗi.
- DateInput: click được cả input/icon, ngày/tháng/năm dễ đọc, không chọn ngày quá khứ, xử lý timezone Việt Nam và kiểm tra lead time; ưu đãi pre-order chỉ áp dụng đúng rule hiện hành.
- Hiện rõ tổng đơn, phí ship, số cần trả ngay và còn lại, không có phí bất ngờ. Chống double submit, không giả lập thành công khi server lỗi, bảo toàn idempotency của luồng hiện hữu; không gửi email/Telegram/POS hoặc tạo đơn thật khi test.
- Giữ confirmation, tra cứu đơn, referral, tracking và các route/link cũ. Không để dữ liệu khách xuất hiện trong URL, analytics hoặc log công khai.

## 8. Admin, data, configuration
- Không đổi UI admin ngoài phạm vi được giao; khi nâng cấp admin, ưu tiên thao tác nhanh, bảng dễ đọc, lọc, tìm, bulk action có xác nhận, trạng thái rõ; không bỏ quyền, kiểm tra kho, voucher, xuất báo cáo, CTV, story editor, template.
- Dùng theme config hiện có, CSS variables và upload font registry. Nếu thay theme, preview phải dùng component thật ở desktop/mobile; có Save/Reset và fallback an toàn; không xóa font đang được dùng. Không phá dữ liệu config, cache hay tùy biến theo section.
- Dữ liệu Firestore có thể khác fallback code; ưu tiên nguồn động hợp lệ. Không ghi đè DB, reset cache của khách, xóa dữ liệu cũ hoặc migration hàng loạt trong thay đổi giao diện.
- Giữ tương thích type/interface, ID sản phẩm, SKU, frame, template, order, referral. Nếu cần migration: kế hoạch, backup, compatibility, rollback và phê duyệt trước.
- Kiểm tra dữ liệu nhạy cảm trong StoreConfig: credential tích hợp chỉ nên nằm ở server, không đưa vào client bundle hay document đọc công khai. Đây là mục audit, không phải kết luận đã lộ bí mật.

## 9. Mobile-first, accessibility, motion
- Test tối thiểu viewport 320/375/390/430/768/1024/1440 px; ưu tiên iOS Safari và Android Chrome, sau đó desktop. Không horizontal overflow toàn trang, không CTA dưới bàn phím hoặc home indicator.
- Touch target khoảng 44×44 CSS px; focus rõ, keyboard navigation, label input, alt ảnh, dialog focus trap/Escape, contrast WCAG AA; trạng thái không chỉ dựa vào màu.
- Sticky chỉ khi giúp hành trình; tôn trọng safe-area-inset-bottom và keyboard, không chồng header, popup, cart và CTA. Modal/sheet phải có đóng, cuộn đúng, focus restore.
- Motion 150–250ms cho phản hồi nhẹ, 250–400ms cho chuyển vùng khi phù hợp; ưu tiên opacity/transform, hỗ trợ prefers-reduced-motion. Không trì hoãn thao tác để chờ hiệu ứng.
- Trang web cho phép zoom/accessibility; canvas có xử lý gesture riêng. Audit viewport hiện có và tránh disable zoom toàn site nếu không cần thiết.

## 10. Performance, SEO, analytics
- Audit flash font/ảnh, layout shift, loading và vị trí popup; giữ kích thước ảnh cố định; dùng srcset/format phù hợp khi khả thi, lazy load ngoài màn hình, ưu tiên hero và preview cần ngay. Không thêm library lớn chỉ vì một hiệu ứng nhỏ.
- Dùng cache hợp lý, tránh fetch/re-render trùng, giữ dynamic config không reset khi sync, đo trước/sau. Mục tiêu tham khảo Core Web Vitals p75: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1; không tuyên bố đạt nếu chưa đo.
- Preserve title, description, canonical khi có, metadata, OG, deep links, PWA manifest và favicon. Không đổi URL chỉ vì đổi thiết kế; nếu cần redirect, có mapping rõ.
- Preserve funnel events, Meta Pixel và tracking/referral hiện có; kiểm tra không double-fire khi rerender. Không thu thập PII vô cớ; test bằng sandbox/dev nếu có.
- Phân tích funnel: xem mẫu → mở studio → chọn khung → hoàn thành thiết kế → cart → checkout → đơn thành công; xem riêng mobile/desktop. Không bịa số baseline hoặc uplift.

## 11. Security và deployment
- Không đưa secret, token, PII, private order data, credential, log chứa dữ liệu khách vào commit, tài liệu, screenshot hoặc chat. Repo này public: chỉ giữ hướng dẫn chung và thông tin vốn công khai; không chép dữ liệu kinh doanh nội bộ.
- Server xác thực quyền admin/staff, request và dữ liệu thanh toán; không dựa vào việc ẩn nút/UI. Review Firestore/Storage Rules và auth trước thay đổi quyền. Không dùng disable right-click/obfuscation như biện pháp bảo mật.
- Không chạy production write, tự đổi tên miền/DNS/SSL, env, rule, payment provider hoặc deploy production khi chỉ được yêu cầu sửa UI/tài liệu. Domain outage phải chẩn đoán riêng, không rewrite app để chữa DNS.
- Dùng branch/PR nhỏ, kiểm tra diff, không force push, không revert thay đổi của người khác. Tránh nhiều deploy không cần thiết; gom thay đổi theo phase, preview và có rollback commit rõ. Đọc cấu hình Vercel hiện tại trước deploy, không giả định kết nối domain đã xác minh.

## 12. Workflow bắt buộc mỗi task
1. Đọc AGENTS.md, README, git status/diff, cấu trúc file và yêu cầu mới. Không suy đoán file hay chức năng.
2. Audit hành trình thật và tìm root cause. Ghi scope, phạm vi không sửa, trạng thái chưa rõ. Nếu chỉ review thì không tự sửa; nếu đã được giao sửa thì thực hiện trong scope.
3. Chọn giải pháp phù hợp design system đang có; tái sử dụng component, token, service, translation; giữ code modular. Không rewrite toàn bộ hoặc thay framework vô lý.
4. Sửa theo từng nhóm nhỏ; ưu tiên functional correctness trước polish. Không thêm nút vô dụng, placeholder, fake success, dữ liệu giả hay chức năng nửa vời.
5. Chạy npm run lint và npm run build; ghi lỗi baseline nếu có. Test tương tác thật, responsive và các luồng liên quan; dùng test data, không tạo giao dịch thật. Nếu không có môi trường browser/credentials, ghi rõ phần chưa test.
6. Review diff, screenshot before/after trên desktop/mobile khi có browser; check console/network, regressions và dữ liệu. Không báo hoàn thành nếu chỉ nhìn code.
7. Báo cáo ngắn tiếng Việt: đã sửa gì, file/commit, lý do, kết quả test thực tế, vấn đề còn lại, ảnh hưởng deploy, bước tiếp theo. Không khen/chê cảm tính, không hứa công việc chưa làm.

## 13. Checklist acceptance (tùy phạm vi)
- [ ] Visual đồng bộ, hình ảnh thật, hierarchy rõ, CTA có tác dụng.
- [ ] Mobile không overflow, không che preview/CTA; desktop cân đối.
- [ ] Nav, back/forward, deep link, reload hoạt động; không mất draft/cart.
- [ ] Studio: chọn khung, template, text, ảnh, nhân vật, set, màu, phụ kiện, transform và summary giữ đúng hành vi.
- [ ] Giá preview/cart/checkout thống nhất, tồn kho/discount/shipping không regress.
- [ ] Date, form validation, submit error/retry, confirmation và lookup đúng; không tạo đơn thật trong test.
- [ ] Admin, data, auth, translations, SEO, analytics và tích hợp không bị phá.
- [ ] Loading/empty/error/success, keyboard, focus, reduced-motion và ảnh/font chậm đã được xem xét.
- [ ] Typecheck/build pass hoặc ghi rõ lỗi; screenshot và test thực tế nếu có; không lộ secrets/PII.
- [ ] Không thay DNS, rule hoặc production config ngoài scope. Commit/rollback rõ ràng.

## 14. Roadmap redesign đề xuất (chưa phải lệnh triển khai)
P0 — Baseline: xác nhận môi trường production thực tế, audit route/flow, chụp desktop/mobile, ghi vấn đề, xác nhận dữ liệu sản phẩm và tracking; không đụng DNS.
P1 — Foundation: design tokens, typography, image loading, header/footer, button/input, spacing, popup/sheet và accessibility. Tận dụng theme hiện có, kiểm tra config động.
P2 — Storefront: homepage và collection/product discovery; tập trung ảnh thật, câu chuyện, CTA rõ, điều hướng sản phẩm.
P3 — Studio: layout responsive, preview ổn định, chọn mẫu/nhân vật/layer, giá và điều hướng bốn bước; giữ render và order contracts.
P4 — Conversion: cart, checkout, date input, thông tin thanh toán, error/retry và confirmation; xác nhận nghiệp vụ trước khi thay.
P5 — Secondary pages/admin: business, about, warranty, lookup, CTV, admin usability theo phạm vi được duyệt.
P6 — QA và tối ưu: full regression, performance, SEO, analytics, security review; đo lại, nghiệm thu, deploy có kiểm soát.
Không triển khai toàn roadmap một lượt. Mỗi phase có diff nhỏ và acceptance cụ thể. Chưa có live UI audit trong lần soạn tài liệu này; roadmap là thứ tự đề xuất, không phải danh sách lỗi đã được xác nhận.
