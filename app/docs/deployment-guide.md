# Hướng dẫn triển khai (deployment)

Hướng dẫn **từng bước, có lệnh**. [release-runbook.md](release-runbook.md) là danh sách kiểm và quy tắc quay lui; tài liệu này nói **làm thế nào**. Mục **[ANH]** là việc chủ sản phẩm làm bên ngoài mã nguồn. Lệnh EAS/Expo thay đổi theo phiên bản — đối chiếu tài liệu chính thức của Expo khi chạy.

Hai thứ cần triển khai: **(A) dịch vụ gửi mã OTP/email** và **(B) ứng dụng di động**. Làm A trước vì production cần URL của A.

---
## A. Dịch vụ gửi mã (email/OTP)
Hợp đồng: [api-reset-code.md](api-reset-code.md). Dịch vụ rất nhỏ: nhận `POST`, kiểm tra, gửi một email cố định.

### A1. Mã tham chiếu tối thiểu (Node 22, Express, Nodemailer) — **ví dụ để tham khảo**
Nhà cung cấp email/SMTP **[ANH quyết định]**. Ví dụ này chưa thuộc repo; đặt ở kho riêng.
```js
// server.mjs — npm i express nodemailer
import express from 'express';
import nodemailer from 'nodemailer';

const { SMTP_URL, MAIL_FROM, PORT = 8080 } = process.env;          // bí mật nằm ở biến môi trường của máy chủ
const mail = nodemailer.createTransport(SMTP_URL);
const app = express();
app.use(express.json({ limit: '2kb' }));
app.set('trust proxy', 1);

// Giới hạn tần suất đơn giản trong bộ nhớ: thay bằng Redis khi chạy nhiều bản sao.
const hits = new Map();                                              // khóa -> mảng thời điểm
const allow = (key, max, windowMs) => {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) return false;
  arr.push(now); hits.set(key, arr); return true;
};

app.post('/otp', async (req, res) => {
  const { email, code, ttlMinutes } = req.body ?? {};
  const okEmail = typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const okCode = typeof code === 'string' && /^\d{4,10}$/.test(code);
  const okTtl = Number.isInteger(ttlMinutes) && ttlMinutes > 0 && ttlMinutes <= 60;
  if (!okEmail || !okCode || !okTtl) return res.sendStatus(400);
  // Theo IP và theo email; số liệu do anh chọn, nên đặt qua biến môi trường.
  if (!allow(`ip:${req.ip}`, 20, 3_600_000) || !allow(`em:${email.toLowerCase()}`, 5, 3_600_000))
    return res.sendStatus(429);
  try {
    await mail.sendMail({
      from: MAIL_FROM, to: email,
      subject: 'Mã xác minh đặt lại mật khẩu PFM',
      text: `Mã xác minh của bạn là ${code}. Mã có hiệu lực trong ${ttlMinutes} phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
    });
    res.sendStatus(204);
  } catch { res.sendStatus(502); }                                   // không ghi mã vào log
});
app.get('/healthz', (_q, r) => r.sendStatus(200));
app.listen(PORT);
```
Điểm cố ý: nội dung thư **cố định** (không cho client chèn văn bản), kiểm tra đầu vào chặt, giới hạn tần suất, **không log mã**.

### A2. Triển khai
1. **[ANH]** Chọn nơi chạy (VPS, container, nền tảng PaaS) và tên miền, ví dụ `otp.<miền của anh>`.
2. Đóng gói bằng Docker (tùy chọn):
   ```dockerfile
   FROM node:22-slim
   WORKDIR /app
   COPY package*.json ./
   RUN npm ci --omit=dev
   COPY server.mjs .
   USER node
   EXPOSE 8080
   CMD ["node", "server.mjs"]
   ```
3. Đặt biến môi trường trên máy chủ (không đưa vào git): `SMTP_URL`, `MAIL_FROM`.
4. **TLS bắt buộc:** đặt sau reverse proxy/nền tảng có https hợp lệ. Ứng dụng từ chối URL `http` công khai.
5. Cấu hình email để **thư không vào spam**: SPF, DKIM, DMARC cho tên miền gửi **[ANH]**.
6. Giám sát: `/healthz`, cảnh báo khi tỉ lệ 5xx/429 tăng bất thường; **không** ghi nội dung thư hay mã vào log.
7. **Thử nhanh:**
   ```bash
   curl -i -X POST https://otp.example.vn/otp -H 'Content-Type: application/json' \
     -d '{"email":"ban@example.vn","code":"123456","expiresAt":"2026-12-04T10:10:00.000Z","ttlMinutes":10}'
   ```
   Kỳ vọng `204` và nhận được thư; gửi vượt giới hạn → `429`.

### A3. Gia cố thêm (khuyến nghị trước khi công khai rộng)
Endpoint này công khai (app không chứa bí mật) nên có thể bị lạm dụng gửi thư rác. Cân nhắc: giới hạn toàn cục; kiểm tra tính toàn vẹn ứng dụng (Apple App Attest / Google Play Integrity); CAPTCHA khi vượt ngưỡng; chặn danh sách email dùng một lần nếu cần. Mối nguy này là R6 trong [security.md](security.md).

---
## B. Ứng dụng di động (EAS)
### B1. Chuẩn bị một lần
1. **[ANH]** Tài khoản Expo, Apple Developer, Google Play Console.
2. **[ANH]** Chốt định danh, sửa `mobile/app.json`: `ios.bundleIdentifier`, `android.package` (đang là `vn.example.pfm`), `name`, `version`. Sau phát hành rất khó đổi.
3. Cài công cụ và đăng nhập:
   ```bash
   npm i -g eas-cli
   eas login
   cd app/mobile && eas build:configure     # tạo eas.json
   ```
4. Cấu hình `eas.json` (đề xuất):
   ```json
   {
     "cli": { "appVersionSource": "remote" },
     "build": {
       "preview": {
         "distribution": "internal",
         "env": { "EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE": "1" }
       },
       "production": {
         "autoIncrement": true,
         "env": { "EXPO_PUBLIC_RESET_DELIVERY_URL": "https://otp.example.vn/otp" }
       }
     },
     "submit": { "production": {} }
   }
   ```
   Hồ sơ `production` **không** được có `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE`. URL OTP không phải bí mật (nó nằm trong gói app), nên đặt trong `env` của hồ sơ là chấp nhận được.
5. Đối chiếu bảng biến ở [environments.md](environments.md) và [configuration.md](configuration.md).

### B2. Bản thử nội bộ (preview)
```bash
cd app && npm run check
cd mobile
eas build --profile preview --platform all
```
Cài bản preview cho tester (iOS cần đăng ký thiết bị/TestFlight; Android nhận APK/AAB nội bộ). Chạy [device-test-checklist.md](device-test-checklist.md).

### B3. Bản production
```bash
cd app && npm run check                 # phải xanh
# cập nhật version trong mobile/app.json; chuyển [Unreleased] của CHANGELOG sang số phiên bản
git tag vX.Y.Z && git push --tags       # chỉ khi anh đồng ý
cd mobile
eas build --profile production --platform all
```
Kiểm tra bản build production: màn quên mật khẩu **không hiện mã** và email thật được gửi (cổng bắt buộc ở [release-runbook.md](release-runbook.md) mục 2).

### B4. Nộp lên cửa hàng
```bash
eas submit --platform ios       # lên TestFlight trước
eas submit --platform android   # lên kênh nội bộ/closed testing trước
```
Điền hồ sơ theo [store-listing.md](store-listing.md); đăng chính sách quyền riêng tư (đã được luật sư duyệt) lên một URL công khai. Sau khi thử ổn: phát hành **từng phần** (staged rollout/phased release) 10% → 50% → 100%.

### B5. Cập nhật qua mạng (OTA)
Chưa cấu hình. Nếu dùng EAS Update, **thận trọng**: bản cập nhật JS có thể chứa migration CSDL và chạy ngay trên máy người dùng, mà migration **không có đường quay lui** ([release-runbook.md](release-runbook.md) mục 5). Chỉ dùng OTA cho thay đổi không đụng migration, và phải thử nâng cấp từ bản trước với dữ liệu thật.

---
## C. CI/CD (đề xuất, chưa có trong repo)
Tối thiểu: chạy `npm run check` cho mọi Pull Request. Ví dụ GitHub Actions — **chưa thêm vào repo**, thêm khi anh đồng ý:
```yaml
# .github/workflows/check.yml
name: check
on: [pull_request, push]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm, cache-dependency-path: app/package-lock.json }
      - run: npm ci
        working-directory: app
      - run: npm ci
        working-directory: app/mobile
      - run: npm run check
        working-directory: app
```
Build/nộp qua EAS có thể tự động hóa sau bằng `eas build --non-interactive` với token Expo lưu trong GitHub Secrets. Bí mật không đưa vào mã nguồn; ai giữ token ghi ở [environments.md](environments.md).

---
## D. Sau khi triển khai
1. Smoke test trên máy thật: cài mới, đăng ký, quên mật khẩu (email đến, không hiện mã), thêm giao dịch, xuất, khôi phục.
2. Theo dõi 48 giờ đầu: đánh giá cửa hàng, email hỗ trợ, tỉ lệ lỗi dịch vụ OTP.
3. Ghi lại phiên bản, ngày, người phát hành, ghi chú vào `CHANGELOG.md`.
4. Có sự cố → [incident-response.md](incident-response.md); không có đường quay lui CSDL nên **dừng staged rollout** và phát bản vá.

## E. Bảng sự cố triển khai thường gặp
| Triệu chứng | Nguyên nhân thường gặp | Xử lý |
|---|---|---|
| Production vẫn hiện mã trên màn quên mật khẩu | Hồ sơ đặt `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE=1`, hoặc build dev | Bỏ biến, build lại hồ sơ production |
| Production không có mã và không có email | Thiếu/ sai `EXPO_PUBLIC_RESET_DELIVERY_URL` (chế độ `off`), URL không phải https, hoặc dịch vụ lỗi | Kiểm tra URL, `curl` thử, xem log dịch vụ |
| Email vào thư rác | Thiếu SPF/DKIM/DMARC | Cấu hình bản ghi DNS cho miền gửi |
| Dịch vụ trả 429 với người dùng thật | Giới hạn quá chặt hoặc nhiều người dùng chung IP | Điều chỉnh giới hạn theo email nhiều hơn theo IP |
| Đổi biến mà app không đổi hành vi | `EXPO_PUBLIC_*` nhúng lúc **build** | Build lại |
| EAS build lỗi gói/phiên bản | Lệch phiên bản Expo SDK hoặc `package-lock` | `npx expo install --check` ở `mobile`, build lại |
| Cửa hàng từ chối | Khai báo quyền riêng tư không khớp hành vi, thiếu chính sách | Đối chiếu [store-listing.md](store-listing.md) và [data-policy.md](data-policy.md) |
