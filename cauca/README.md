# Đảo Câu Cá

## Chạy trên máy bạn
1. Cài Node.js bản LTS: https://nodejs.org
2. Giải nén, mở **cả thư mục** bằng Visual Studio Code (File > Open Folder) hoặc Visual Studio (Open a local folder).
3. Mở Terminal, gõ:

       npm install
       npm start

4. Vào http://localhost:3000
   (Windows: bấm đúp `start.bat` cũng được.)

## Cho bạn bè vào
### Cách 1: cùng Wi-Fi
Gõ `ipconfig`, lấy địa chỉ IPv4, bạn bè vào `http://<IPv4>:3000`. Cho phép Node qua tường lửa nếu Windows hỏi.

### Cách 2: khác mạng, miễn phí, dữ liệu nằm trên máy bạn (nên dùng)
Giữ game đang chạy, mở terminal thứ hai:

    winget install --id Cloudflare.cloudflared
    cloudflared tunnel --url http://localhost:3000

Gửi link `https://....trycloudflare.com` cho bạn bè. Link đổi mỗi lần chạy lại; tắt máy là server tắt.

### Cách 3: server chạy 24/7 kiểu free (Render)
1. Đưa thư mục lên GitHub (không cần node_modules, data).
2. render.com > New > Web Service > chọn repo.
3. Build: `npm install` - Start: `npm start` - gói Free.

Lưu ý gói Free: ngủ sau 15 phút không ai chơi (vào lại chờ khoảng 1 phút), và **mất toàn bộ dữ liệu**
(tiền, cá tự tạo, model tải lên) mỗi khi ngủ / khởi động lại. Hãy giữ mã EVO và mã ROD để nhập lại.

## Quản trị viên
Ai có tên chứa **ti** (vd ti1234, ti456789) hoặc đúng tên **botcaocao7** là admin.
Vì ai cũng đặt được tên như vậy, khi chia sẻ link nên đặt mật khẩu:

- PowerShell: `$env:ADMIN_PASSWORD="matkhau"; npm start`
- CMD: `set ADMIN_PASSWORD=matkhau` rồi `npm start`

Đổi luật tên admin ở hàm `isAdminName` trong `server.js`.

Tên nào đã dùng thì gắn với trình duyệt đó. Đổi máy/trình duyệt: tắt server, xoá tên đó trong `data/db.json`
(mất túi cá của tên đó), hoặc nếu là admin và đã đặt mật khẩu thì đăng nhập bằng mật khẩu.

## Cách chơi
- WASD đi, Shift chạy, ra biển tự lên thuyền. Click mặt nước hoặc F để quăng cần.
- Khi cá cắn: giữ chuột / Space để đẩy thanh lên, giữ cá nằm trong thanh đến khi cột bên trái đầy.

## Admin làm được gì
- Tạo / sửa cá: chỉ số, đảo, thời tiết, giờ, điểm riêng, dáng, màu, hiệu ứng, model .glb hoặc ráp khối.
- **Mã EVO**: bấm "Xuất mã con này" để chia sẻ; dán mã rồi "Thêm từ mã" là có con đó.
- Gọi (triệu hồi) sinh vật, đổi / tự tạo thời tiết, đổi giờ, cộng tiền, thông báo, mời người ra.

## Model 3D
`public/models/rod.glb` là model cần mẫu. Model tải trên mạng: chọn định dạng **.glb**, dưới 6MB,
ảnh nhúng bên trong, giấy phép cho phép dùng (CC0 là thoải mái nhất, vd kenney.nl, opengameart.org, poly.pizza).
Nạp ở "Chỉnh cần" hoặc trong form tạo cá; chỉnh cỡ và xoay nếu bị lệch.

## Sửa nội dung
`gamedata.js`: đảo, cá, cần bán, thời tiết.
