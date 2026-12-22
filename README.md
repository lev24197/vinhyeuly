# Học Tiếng Trung — Dễ Hiểu Cho Người Mới

Ứng dụng web học tiếng Trung cơ bản **miễn phí, thân thiện cho người mới bắt đầu** (từ con số 0), tối ưu cho **điện thoại màn hình dọc (`375×667`, `390×844`, `414×896`) lẫn máy tính**, chạy mượt **không cần mạng** và **lưu tiến độ riêng từng tài khoản ngay trên máy**.

- **Dùng trực tiếp ngay:** [https://lev24197.github.io/vinhyeuly/](https://lev24197.github.io/vinhyeuly/)

---

## Điểm nổi bật

- **Lộ trình 60 ngày bấm thẻ gọn gàng (`Học ngay`)**:
  - **90 bộ bài học thẻ chạm (`1.021` thẻ)** gồm **60 ngày học chính** (Tháng 1 nền tảng + Tháng 2 giao tiếp tự nhiên), **20 tình huống đời sống** (gọi món, mua đồ, đi taxi, khám bệnh, nhận hàng, hỏi giờ mở cửa, thanh toán…), **8 bài ôn chốt tuần** và **2 bài tổng kết tháng**.
  - Mỗi thẻ vừa khít 1 màn hình điện thoại ngay cả khi bật **Chữ lớn dễ đọc**, kèm **80 hình minh họa tương tác chạm để nghe** có âm thanh rõ ràng.
- **6 công cụ thực hành chuyên sâu (`Luyện thêm`)**:
  1. **Tình huống giao tiếp** — 20 tình huống thực tế có lọc chủ đề & nút nghe nhanh 1 chạm.
  2. **Viết chữ chấm điểm %** — tô theo nét chuẩn `米字格`, **371 chữ Hán học sẵn không cần mạng** + mở rộng 9.574 chữ khi có mạng, dán cụm từ bất kỳ để luyện từng chữ.
  3. **Luyện nói & thanh điệu %** — luyện 4 dấu giọng, ma trận 16 cặp thanh nối, 10 cặp âm bẫy người Việt và 20 câu đọc theo nhịp, chấm độ cao giọng theo nền giọng Nam/Nữ.
  4. **Nghe phân biệt âm** — nghe nhận thanh điệu, phân biệt 10 cặp phụ âm dễ nhầm và gắn dấu thanh câu ngắn.
  5. **Bảng phát âm & khẩu hình** — tra 400+ âm tiết có hình miệng minh họa và 15 mẫu đổi dấu khi đọc liền.
  6. **Tài liệu & in giấy viết** — 6 sổ tay tóm tắt dễ tra cứu & công cụ tạo giấy ô vuông `米字格` khổ A4 để in trực tiếp.
- **Cá nhân hóa nhẹ nhàng & học không cần mạng (`Tôi`)**:
  - **Tài khoản cục bộ trên máy** (hỗ trợ gõ tên tiếng Việt có dấu, tách riêng tiến độ từng người học).
  - **2 giao diện Sáng / Tối đạt chuẩn tương phản WCAG AAA (`>= 7.0:1`)**, bật/tắt **Chữ lớn dễ đọc**, **Âm thanh bấm nút** và **Tốc độ đọc (Vừa phải / Chậm dễ nghe)**.
  - **Service Worker tải sẵn ngay từ lần mở đầu tiên** (`WARM_CORE_ASSETS`) để vẫn mở lại và học bài bình thường khi bật Chế độ Máy Bay.

---

## Chạy và kiểm thử trên máy cá nhân

```bash
# Cài đặt thư viện
npm install

# Chạy môi trường phát triển (mặc định http://localhost:5173)
npm run dev

# Kiểm tra TypeScript toàn dự án
npm run typecheck

# Build bản production (packages/shared + apps/web)
npm run build:web

# Chạy toàn bộ bộ kiểm thử tự động & chốt chất lượng CI (19 bộ / 102+ test)
npm test
```

---

## Cấu trúc dự án

- `packages/shared/src/deck60/`: Giáo trình **90 bộ thẻ chạm** chia tách theo tháng (`month1`, `month2`, `extra`, `summaries` siêu nhẹ để mở trang đầu cực nhanh), kiểm tra bởi bộ test toàn vẹn nội dung & ngữ âm.
- `packages/shared/src/{audio,hanzi,pinyin,progress,resources}/`: Thuật toán chấm thanh điệu, chấm nét chữ Hán, dữ liệu phát âm, quy tắc đổi dấu và kho sổ tay/mẫu giấy in.
- `apps/web/src/components/{shell,deck,writing,tones,listening,pinyin,resources}/`: Giao diện 3 tab dọc tối giản (`Học ngay` · `Luyện thêm` · `Tôi`), 80 hình minh họa SVG tương tác chạm nghe và 6 công cụ luyện tập tải theo nhu cầu.
- `apps/web/public/`: Service Worker offline (`sw.js`), Web App Manifest (`manifest.webmanifest`) và bộ icon / ảnh chia sẻ (`og-card.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon.svg`).
- `.github/workflows/deploy-pages.yml`: CI/CD tự động kiểm tra TypeScript, build production, chạy đầy đủ test và xuất bản lên GitHub Pages.

---

## Bản lưu trữ lịch sử

- Nhánh `archive/hanzi-studio-v2.1` (tag `v2.1-hanzi-studio-archive`): Bản lưu trữ nguyên vẹn của phiên bản v2.1 trước khi tái thiết kế giao diện thẻ chạm v3.
- Nhánh `archive/couple-games-v6.1` (tag `v6.1-couple-games-archive`): Bản lưu trữ nguyên vẹn của bộ trò chơi cặp đôi trước đó.
