# Thiệp cưới Ngọc & Thủy

React, TypeScript và Vite; xuất website tĩnh lên [GitHub Pages](https://ngocnv0410.github.io/ngoc-thuy-wedding/).

```sh
npm ci
npm run dev
npm test
npm run build
```

Nội dung thiệp nằm trong `src/content/wedding.ts`; thông tin mừng cưới ở `src/content/accounts.json`.

## Màn mở thiệp Ivory Garden

Cửa giấy ngọc trai sáng, hoa mẫu đơn nổi và hai dải sáng nhũ vàng. Mở bằng phối cảnh CSS
để cùng một thiết kế hiển thị toàn màn hình trên điện thoại, tablet và desktop; giữ đầy đủ viền và hoa.
Ảnh chân dung của Ngọc và Thủy nằm phía trên dấu sáp. Sau khi mở cửa, khách dùng liên kết thường thấy ảnh
cưới trong khung vòm trên bìa cùng hai nhân vật chibi. Hai liên kết nhạc có bìa nhảy riêng.
Bộ chọn chế độ thiệp đã được bỏ; nút nhạc mở trình phát và bật/tắt nhạc nền.
Giữ thao tác bỏ qua, mở lại, bàn phím và chế độ giảm chuyển động.
Xem [thiết kế và kiểm tra màn mở thiệp](docs/opening-ivory-garden.md).

## Nhạc theo liên kết

Link thường dùng bản nhạc trong `wedding.ts`. Các liên kết cũ `?music=bangbangbang` và `?music=bad` vẫn giữ bản nhạc và điệu nhảy tương ứng; `?music=youtube` trở về bản mặc định. Nút “Chia sẻ thiệp” giữ bản nhạc của liên kết. Nhạc chỉ phát sau thao tác bật nhạc của khách.

## Build và triển khai

CI dùng một job để kiểm tra secret/cấu hình Firebase, cài dependencies từ lockfile
với npm cache, build và deploy GitHub Pages. Unit test và Firestore Rules test
chạy ở máy phát triển bằng `npm test` và `npm run test:rules`; CI không cài Java
hay chạy emulator.
Thiếu Firebase API key hoặc build lỗi vẫn dừng triển khai.

## Lời chúc với Firebase Firestore

Khách có thể gửi tên và lời chúc trực tiếp từ trình duyệt; danh sách cập nhật theo thời gian thực. Không cần server riêng hoặc Cloud Functions. Firebase SDK chỉ tải khi khách đến gần phần lời chúc.

Xem [hướng dẫn cấu hình Firebase, Firestore Rules và chạy thử](docs/FIREBASE.md).

Mục lời chúc chỉ công khai khi có Firebase Web config và `firebaseGuestbookReady = true` trong `src/content/firebase.ts`, sau khi database, Rules và Anonymous Auth đã sẵn sàng. API key chỉ lấy từ **Repository Secret `VITE_FIREBASE_API_KEY`** khi deploy GitHub Pages; không ghi khóa vào source. Chạy local dùng `.env.local` theo `.env.example`. Các định danh project công khai vẫn nằm trong file cấu hình; không đưa service-account key vào frontend.

Workflow chạy `node scripts/check-secrets.mjs` để chặn Google API key ghi trực tiếp trong file được Git theo dõi. Firebase Web key vẫn xuất hiện trong JavaScript sau khi build; cần giới hạn API/domain và giữ Firestore Rules. Xem [hướng dẫn xử lý cảnh báo và thay khóa](docs/API-KEY-SECURITY.md).

```sh
# Tự khởi động emulator, kiểm tra quyền và tắt emulator sau khi xong.
npm run test:rules
```

## Chibi và ảnh cưới

Các block dùng `ChibiStory` với động tác theo nội dung, dùng chung bộ chibi đã duyệt.
Vòng lặp chỉ chạy khi cảnh trong khung nhìn, cửa mở đầu đã đóng và tab đang hiển thị;
chế độ giảm chuyển động giữ hình tĩnh. Không tự phát nhạc.

Hai sự kiện trong `src/content/wedding.ts` đang dùng giờ **minh họa** 09:00–11:00.
Khi chốt lịch, thay giờ rồi bỏ `sampleTime`; nhãn mẫu trên thiệp và lịch xuất sẽ tự bỏ.
Giữ nguyên ngày cưới và địa điểm thật.

Album gồm 24 ảnh cưới theo thứ tự trong `src/content/gallery.ts`. Vuốt ngang, bấm ảnh bên cạnh
hoặc chọn ảnh trên dải thu nhỏ để đổi ảnh chính. Bàn phím hỗ trợ phím mũi tên trái và phải,
`Home` để về ảnh đầu và `End` để đến ảnh cuối. Bấm ảnh chính hoặc bấm lại ảnh thu nhỏ đang chọn
để xem trọn khung hình trong PhotoSwipe. Nhấn `Esc` để đóng.
Lễ ăn hỏi và lễ đón dâu mỗi lễ có một ảnh riêng, khác với 24 ảnh trong album.

Ảnh lưu tại `src/assets/photos/DSC_*.webp`. Vite dùng `vite-imagetools` để tạo các kích cỡ
AVIF và WebP phù hợp với màn hình. `src/content/page-content.ts` ghép ảnh với nội dung thiệp
cho trình duyệt. Giữ `gallery: []` trong `wedding.ts` để các script Node tạo mã QR và ảnh
chia sẻ đọc được dữ liệu mà không cần xử lý import ảnh.
Mục `ceremonyPhotos` trong `page-content.ts` gắn ảnh theo từng ngày lễ. Đổi thứ tự
album vẫn giữ đúng ảnh áo dài cho lễ ăn hỏi và ảnh váy cưới cho lễ đón dâu.

Kiểm tra regression chibi phần lời chúc (chưa gửi, đã gửi, gửi mới, lỗi kết nối):
chạy dev với `VITE_FIREBASE_API_KEY=local-visual-fixture npm run dev`, sau đó chạy
`node scripts/review-chibi-stories.mjs` (cần Playwright như script review chibi bên trên).
Script chặn module dịch vụ bằng fixture trong trình duyệt, kiểm tra chỉ có một nhân vật,
chuyển động khớp tay, giảm chuyển động và không tràn ngang trên mobile/desktop.

Mỗi chương dùng một cử chỉ riêng: bìa Nguyên bản chào/nắm tay, thông tin lễ giới thiệu ngày cưới,
địa điểm dò bản đồ, lời chúc chuyển thư, trạng thái đã gửi đặt tay lên tim/cúi cảm ơn, thẻ quà nhận hộp quà,
cuối thiệp vẫy chào. Chibi giữ nguyên vị trí chân khi diễn các cử chỉ này.
BANG BANG và BAD có vũ đạo theo nhạc trên bìa. Các chương còn lại giữ cử chỉ riêng.

Hai liên kết nhạc có bìa riêng với vòm nhẫn vàng và nút phát ngay dưới cặp đôi.
Trước khi bật nhạc chỉ tải ảnh tĩnh dưới 16 KB cho điệu nhảy đã chọn. Khi bật nhạc,
trình duyệt phát video H.264 không tiếng. BANG BANG BANG chạy ở 24 fps (khoảng 0,96 MB),
BAD ở 60 fps (khoảng 1,63 MB). Đồng hồ nhạc điều khiển tua, tạm dừng, phát lặp và trở lại bìa.
Khi cuộn khỏi bìa, video dừng và nhạc tiếp tục. Chế độ giảm chuyển động giữ ảnh tĩnh.
Nếu video gặp lỗi, thiệp dùng lại bộ WebP theo từng nhóm 16 khung hình.

Sau khi thay bộ WebP của BANG BANG BANG, chạy `node scripts/encode-dances.mjs` (cần FFmpeg có libx264)
để cập nhật video và ảnh tĩnh. Với BAD, [dựng trực tiếp từ mô hình](scripts/bad/README.md)
để xuất video 60 fps và bộ WebP 30 fps. Xem [hướng dẫn kiểm tra trên điện thoại](docs/2.5d-dance.md).

Kiểm tra chuyển động theo chương và chân đứng yên trên bản build/preview bằng
`node scripts/review-chapter-motion.mjs` (mặc định preview ở cổng 4174; có thể đặt
`WEDDING_BASE`). Script cũng kiểm tra liên kết trực tiếp và nút phát nhạc.

## Hoa góc và ảnh nền tiêu đề

Trang dùng cụm mẫu đơn kem ngà có cánh nổi như màn mở đầu, hoa baby và lá olive nhạt.
Bìa/cuối thiệp dùng cụm lớn, rõ nét; các mục dùng cụm vừa; album gọn hơn và góc ảnh nhỏ.
Dải nhũ champagne lướt qua khung nhìn với quầng sáng mềm và nghỉ 4 giây giữa các lượt.
Trên điện thoại, dải sáng tạm dừng khi cuộn và tiếp tục sau khi ngừng cuộn; bỏ blur canvas
và ánh sáng nền bám theo cuộn để giảm vẽ lại toàn màn hình. Góc hoa giữ tĩnh trên màn hình cảm ứng.
Góc ảnh chỉ có hoa lá. Ảnh xem trước khi
chia sẻ link tiếp tục dùng bộ cành lá cũ. Xem [tài nguyên, prompt và kiểm tra](docs/floral-corners.md).

`src/content/heading-photos.ts` cấu hình ba ảnh ngang cho các mục `thong-tin`, `dia-diem`
và `mung-cuoi`. Khi đổi ảnh, cập nhật `image`, mô tả `alt` và chỉnh `focus` (CSS
`object-position`) để khuôn mặt nằm phía trên dải chữ. Ảnh bo hai góc trên và chỉ
mờ dần trong một phần tư cuối ảnh. Khung ảnh rộng bằng phần nội dung trên điện thoại, tối đa
640px trên máy tính, cao tối đa 236px hoặc 284px tùy màn hình. Khi thiếu ảnh hoặc
ảnh không tải được, tiêu đề và nhân vật vẫn hiển thị.
Các tiêu đề có chibi cùng cỡ, co giãn từ 64–86px theo màn hình ở góc: lịch, bản đồ, máy ảnh, phong thư và cảm tạ.
Tiêu đề không có ảnh vẫn giữ nhân vật; phần lời chúc chỉ có một nhân vật, đổi cử chỉ sau khi gửi.

Lá đung đưa 0,4° trên desktop; ảnh hiện dần/thu nhẹ một lần khi vào màn hình. Chuyển động dừng
khi khuất màn hình hoặc tab ẩn; giảm chuyển động hiển thị tĩnh.

Nền giấy được dựng sẵn thành WebP 320×544 (khoảng 1–2 KB mỗi nền), dùng lại cùng seed và
tông màu; không tạo SVG nhiễu/filter hoặc canvas theo chiều cao từng mục khi khách mở trang.
Nền giấy mở đầu dùng một mẫu ảnh nhỏ, thay lớp ảnh phóng 10 lần rồi blur trực tiếp.
Chạy `npm run textures` để dựng lại từ mã marble và ảnh cánh cửa hiện có.
Màn mở đầu trên thiết bị cảm ứng dùng 180 hạt sáng ở tối đa 24 fps và canvas mật độ 1×.
Animation của các mục chỉ được khởi tạo khi gần khung nhìn, sau khi mở thiệp.
Điều hướng mục lục trên điện thoại dùng cuộn native, không tween vị trí cuộn mỗi khung hình.
Kiểm tra mở lần đầu với bộ nhớ đệm trống, tải lại, cuộn tới từng mục và phát cả hai bản nhạc
trên mobile WebKit/Chromium bằng `node scripts/review-mobile-performance.mjs` (Playwright;
`WEDDING_BASE` mặc định cổng 4174, hỗ trợ `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH`, `REVIEW_DIR`).
Kiểm tra browser với `scripts/review-heading-photos.mjs` (Playwright tùy chọn như các
script review trên): chạy production preview ở cổng 4178 và dev ở 5173. Có thể đặt
`WEDDING_BASE`, `WEDDING_DEV_BASE`, `CHROMIUM_PATH`, `REVIEW_DIR` để đổi môi trường.

Kiểm tra đồng bộ nhân vật ở năm tiêu đề bằng `scripts/review-heading-characters.mjs`
(Playwright, `WEDDING_BASE` trỏ tới dev có guestbook hoặc website đã triển khai).
Script kiểm tra cỡ nhân vật, không che chữ, không lặp nhân vật và chuyển động không bật nhảy.

Năm tiêu đề dùng `SectionTitle`: serif đứng Cormorant Garamond 500, tối thiểu 30px, họa tiết lá và đôi nhẫn mảnh.
Tiêu đề không có khung hộp; ảnh nền ngang cạnh thẳng, tan dần vào giấy. Chữ luôn hiển thị ngay cả khi khách cuộn nhanh; chỉ họa tiết chuyển động nhẹ.
