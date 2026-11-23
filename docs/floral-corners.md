# Hoa mẫu đơn nổi và nhũ champagne

Các màn bên trong dùng mẫu đơn kem ngà có cánh nổi như màn mở đầu. Bìa/lời cảm tạ dùng
cụm 224–560px, màn nội dung 184–440px, album 136–280px; góc ảnh 64–82px.
Ảnh giữ chiều cao tự động, không kéo méo.

## Tài nguyên và prompt

Tạo bằng **image_gen tích hợp**, nền trong suốt. Tham chiếu phong cách
`src/assets/opening/ivory-garden-gate-wide.webp` và bố cục floral v1.

- `public/images/decor/botanical-floral-corner-v2-320.webp`: 320 × 374.
- `public/images/decor/botanical-floral-corner-v2.webp`: 640 × 747.
- `public/images/decor/botanical-floral-corner-v2-960.webp`: 960 × 1121.
- PNG gốc: `output/imagegen/floral-corner/source-v2.png`.

WebP giữ alpha, thu/phóng đồng tỷ lệ, thêm khoảng trong suốt nhỏ để vừa khung.
Giữ ảnh cũ để tham khảo; website dùng v2.

> Create ONE new transparent floral CORNER artwork for a luxury ivory wedding invitation website. Image 1 is the PRIMARY visual style reference: match its beautiful realistic sculpted ivory PEONIES, dimensional pearl-paper petals, warm cream/beige shadows, pale olive leaves and fine baby's-breath sprays. Image 2 is ONLY a loose reference for the open L-shaped corner composition; replace its small flat watercolor flower with much LARGER and more prominent dimensional peonies like image 1. Place one very large fully open peony at the upper-left bend filling about 40% of the canvas width, plus a medium peony/bud near the upper branch. Let delicate leafy stems and small ivory flowers trail down the LEFT edge and along the TOP. The right/lower center remains empty transparent for text. The blooms should be conspicuous and richly layered at small website sizes, with clear petal definition, not washed out. Pale green leaves are secondary to the large ivory flowers. Portrait 6:7 composition, complete flowers and leaves inside canvas with 2% breathing room, elegant open corner NOT a full wreath, NO text, NO frame, NO background, NO sparkle particles or glowing ribbons, NO heavy detached drop shadow. Genuinely transparent alpha background.

## Ánh sáng và nền

Đã bỏ dải SVG chạy nét và các vệt vàng tĩnh của nền cẩm thạch trong trang.
`MarbleFrame` thêm `foil` (mặc định bật để tương thích); `Stationery` tắt phần nhũ
cũ, giữ nền giấy mềm. Bỏ mask desktop từng làm hoa màn thông tin bị nhạt.

`BotanicalFoil` vẽ luồng nhũ mịn, quầng champagne và điểm lóe nhỏ, cùng bảng màu màn
mở đầu. Góc ảnh không có hiệu ứng. Canvas giới hạn DPR 1.5, khoảng 30 lần vẽ/giây;
240 hạt cho góc hẹp hơn 300px, còn lại 440 hạt. Không nhận tương tác, không đọc bởi trợ năng.

`useVisibleMotion` dừng vòng vẽ khi góc hoa khuất hoặc tab ẩn. Theo dõi `data-opening`
để dừng cả khi mở/xem lại màn cửa. Canvas giữ khung cuối khi tạm dừng và tiếp tục thời
gian khi chạy lại. Giảm chuyển động giữ hoa tĩnh và ẩn canvas.

## Kiểm tra

Chạy `scripts/review-floral-corners.mjs` với Playwright, `CHROMIUM_PATH`,
`WEDDING_BASE` trỏ tới dev server và `CODEX_NODE_MODULES` nếu dùng runtime desktop.
Guestbook giả lập trong trình duyệt, không gửi ra Firebase.

Đã kiểm tra 320×568, 390×844, 768×1024, 1920×1080, 2560×1080, 568×320:
tỷ lệ hoa, không tràn ngang, điều hướng, album, QR, biểu mẫu và xoay màn hình.
Kiểm tra pixel canvas xác nhận nhũ được vẽ/thay đổi khi chạy và giữ nguyên khi dừng
do ẩn tab, khuất màn hình, mở/xem lại cửa hoặc giảm chuyển động.
Build thành công, 170 unit test đạt; lint không có lỗi, còn hai cảnh báo cũ ở chibi.

Ảnh và báo cáo: `output/floral-corners/`.
