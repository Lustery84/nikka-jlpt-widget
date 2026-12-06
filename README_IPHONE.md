# Hướng dẫn cài Nikka Widget N5–N3 lên iPhone

Hệ thống gồm **2 phần đồng bộ với nhau**:
1. **Home Screen Widget thật trên iPhone** (qua app **Scriptable** miễn phí): hiển thị **3 thanh độc lập** (*Ngữ pháp · Từ vựng · Kanji*). Bấm nút **Tiếp ›** ở thanh nào thì chỉ thanh đó lên thẻ mới; chạm vào chữ để xem chi tiết.
2. **Web App / PWA trên Safari**: vuốt ngang từng thanh bằng ngón tay cực mượt, xem đầy đủ cấu trúc + ví dụ ngữ pháp, nghe phát âm bản ngữ Dũng Mori, và xem các từ vựng ghép của từng chữ Kanji.

---

## Cách 1: Chạy ngay trên máy tính & mở trên iPhone (cùng Wi-Fi)

1. Mở terminal tại `d:\wiget` và chạy:
   ```bash
   npm run dev
   ```
2. Xem địa chỉ IP LAN của máy tính (ví dụ `http://192.168.1.15:5173/`).
3. Mở địa chỉ đó bằng **Safari** trên iPhone:
   - Bấm nút **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)** để dùng như app offline.
   - Bấm nút **Widget** ở góc trên bên phải App để copy mã Scriptable đã tự điền sẵn URL của bạn.

---

## Cách 2: Đưa lên mạng miễn phí (Cloudflare Pages / GitHub Pages / Vercel) để dùng mọi lúc 4G/5G

1. Build bản tĩnh:
   ```bash
   npm run build
   ```
2. Đẩy thư mục `d:\wiget\dist` lên Cloudflare Pages / Vercel / GitHub Pages (hoặc `npx wrangler pages deploy dist`).
3. Mở link HTTPS vừa tạo trên iPhone → bấm nút **Widget** ở góc phải → bấm **Copy mã Widget**.

---

## Cài đặt Widget màn hình chính iPhone (Scriptable)

1. Tải **Scriptable** từ App Store (miễn phí, không cần Mac).
2. Mở Scriptable → bấm dấu **`+`** → dán đoạn mã vừa copy (hoặc nội dung file `scriptable/JLPTDailyWidget.js`).
3. Đổi tên script thành chính xác: **`JLPTDailyWidget`**.
4. Bấm nút **Play (▶)** ở góc dưới phải 1 lần để Scriptable tải file `widget-pack.json` (~400KB) về lưu offline trên iPhone.
   - *Mẹo offline hoàn toàn không cần host web*: Chép trực tiếp file `public/data/widget-pack.json` vào thư mục `iCloud Drive/Scriptable/nikka-jlpt/widget-pack.json` trên iPhone là Widget chạy 100% không cần mạng.
5. Ra màn hình chính iPhone → nhấn giữ khoảng trống → **Thêm (+) → Scriptable** → chọn cỡ **Lớn (Large)** (hoặc **Vừa / Medium**) → nhấn giữ Widget → **Sửa tiện ích (Edit Widget)** → chọn Script là **`JLPTDailyWidget`**.

Xong! Từ giờ mỗi ngày mở điện thoại là thấy ngay **1 mẫu Ngữ pháp + 1 Từ vựng + 1 Kanji**, học xong thanh nào bấm **Tiếp ›** ngay trên thanh đó là nó tự nhảy thẻ mới!
