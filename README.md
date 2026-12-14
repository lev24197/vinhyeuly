# Góc Game Hai Đứa 💕 (Vinh & Ly Edition)

Trang web chơi game online dành riêng cho cặp đôi — mở rộng dễ dàng nhiều mini-game trong tương lai!

## 🏝️ Trò chơi #1: Cờ Tỷ Phú — Hành Trình Yêu Thương

- **Bản đồ 40 ô Du Lịch Việt Nam lãng mạn**: Cần Thơ, Bến Tre, Mũi Né, Phan Thiết, Vũng Tàu, Quy Nhơn, Tuy Hòa, Nha Trang, Huế, Đà Nẵng, Hội An, Mộc Châu, Hà Giang, Sa Pa, Ninh Bình, Cát Bà, Vịnh Hạ Long, Côn Đảo, Phú Quốc, Đà Lạt, Hà Nội, TP. Hồ Chí Minh... cùng 4 Nhà Ga và 2 Hãng Tiện Ích.
- **Đầy đủ luật Cờ Tỷ Phú chuẩn**:
  - Tung 2 xúc xắc & luật tung đôi (tung đôi 3 lần liên tiếp ra Đảo Hoang).
  - Mua đất hoặc mở **Đấu giá** trực tiếp giữa người chơi.
  - Tính tiền thuê chính xác: đất đơn, trọn bộ màu nhân đôi (x2), 1–4 nhà, Khách sạn, 1–4 nhà ga, 1–2 tiện ích.
  - **Xây nhà & Khách sạn** theo luật xây đều (even-building), bán nhà, thế chấp & chuộc lại đất.
  - **Thương lượng / Giao dịch** đất + tiền Xu + thẻ miễn phí rời Đảo Hoang kèm lời nhắn năn nỉ dễ thương.
  - 32 thẻ **Thư Tình Bất Ngờ (Cơ Hội)** & **Hộp Quà Kỷ Niệm (Khí Vận)**.
  - Hai chế độ chơi: **Cổ điển** (đến khi phá sản) & **Hẹn Hò Nhanh** (25 vòng — tổng tài sản cao nhất thắng).
- **Chơi cùng người yêu hoặc thêm 1–2 Bot AI thông minh**.
- **Tương tác cặp đôi**: Chat trực tiếp, thả biểu cảm bay lên bàn cờ (`❤️ 😂 😭 😱 🔥 💸 🎉 😘`) và hiệu ứng âm thanh sinh động.

---

## 🌐 Cách Chơi Online Với Người Yêu

### Cách 1: Chơi miễn phí ngay trên GitHub Pages (Online P2P)
1. Vào GitHub repository: **Settings → Pages → Build and deployment → Source: `GitHub Actions`**.
2. Đợi workflow `Deploy Góc Game Hai Đứa to GitHub Pages` chạy xong (~1 phút).
3. Mở trang web tại: **`https://lev24197.github.io/vinhyeuly/`**.
4. Một người bấm **Tạo Phòng Online (Online P2P)** → bấm **Sao chép Link Mời 💕** gửi cho người thương → vào chơi ngay!

### Cách 2: Deploy Server Socket.IO miễn phí lên Render (ổn định 100% trên mọi mạng 4G/5G)
1. Vào [render.com](https://render.com) → **New → Blueprint** → kết nối repository GitHub `vinhyeuly`.
2. Render tự đọc file `render.yaml`, build cả frontend & backend và cấp đường dẫn `https://<ten-app>.onrender.com`.
3. Hai bạn mở cùng đường dẫn đó và chọn chế độ **Server Socket.IO** để chơi siêu mượt trên cả Wi-Fi lẫn 4G/5G!

---

## 💻 Chạy Trên Máy Cá Nhân (Local Development)

```bash
# Cài đặt gói phụ thuộc
npm install

# Chạy song song Server Socket.IO (port 3001) và Web Frontend (port 5173)
npm run dev

# Chạy toàn bộ kiểm thử tự động
npm test

# Kiểm tra TypeScript & build production
npm run typecheck
npm run build
```

## 📁 Cấu Trúc Dự Án

- `packages/shared`: Logic game thuần TypeScript (`MonopolyEngine`, `BotAI`, bản đồ 40 ô, 32 lá bài, danh mục game).
- `apps/server`: Backend Node.js + Express + Socket.IO quản lý phòng, reconnect, Bot loop và phục vụ static production.
- `apps/web`: Frontend React 19 + TypeScript + Vite + Tailwind CSS với lớp `GameTransport` hỗ trợ 3 chế độ (`P2P WebRTC`, `Socket.IO`, `Chơi 1 Máy / Bot AI`).
- `.github/workflows/deploy-pages.yml`: CI/CD tự động test, build và xuất bản lên GitHub Pages.
