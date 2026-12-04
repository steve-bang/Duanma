# Hồ sơ đăng cửa hàng ứng dụng (bản nháp để dán)

Mục **[CẦN ĐIỀN]** do chủ sản phẩm quyết định. Hiện chưa có thanh toán thật và chưa có máy chủ đồng bộ — mô tả không được hứa những thứ này.

## Thông tin chung
| Mục | Nội dung |
|---|---|
| Tên | **[CẦN ĐIỀN]** (≤ 30 ký tự) |
| Phụ đề (iOS, ≤ 30) | **[CẦN ĐIỀN]** ví dụ gợi ý: "Quản lý chi tiêu cá nhân" |
| Danh mục | Tài chính (Finance) |
| Ngôn ngữ chính | Tiếng Việt |
| Nhà phát triển | **[CẦN ĐIỀN]** |
| URL chính sách quyền riêng tư | **[CẦN ĐIỀN: đăng [legal/privacy-policy.md](legal/privacy-policy.md) đã duyệt]** |
| URL hỗ trợ / email | **[CẦN ĐIỀN]** |
| Bundle ID / package | **[CẦN CHỐT]** thay `vn.example.pfm` |
| Giá | Miễn phí (có gói Premium **[CẦN QUYẾT ĐỊNH nếu bán]**) |

## Mô tả ngắn (Google Play, ≤ 80 ký tự) — gợi ý
Ghi chép thu chi, ngân sách và mục tiêu tiết kiệm bằng tiếng Việt.

## Mô tả đầy đủ — gợi ý
PFM giúp bạn theo dõi tiền bạc đơn giản:
- Ghi thu, chi, chuyển khoản; nhiều ví, tài khoản; hỗ trợ ngoại tệ.
- Ngân sách theo tháng kèm cảnh báo khi gần vượt.
- Mục tiêu tiết kiệm có mốc và ước tính thời gian hoàn thành.
- Tài sản, khoản nợ và tài sản ròng; lịch trả nợ ước tính.
- Giao dịch định kỳ tự động, dự báo dòng tiền.
- Báo cáo theo tháng/quý/năm, xuất CSV hoặc PDF.
- Ẩn số dư, khóa bằng Face ID/vân tay.
- Dữ liệu lưu trên máy của bạn; có xuất và khôi phục bản sao lưu.
- Gia đình: chia sẻ số dư tài khoản chọn lọc (chỉ đọc).

*Lưu ý trung thực:* dữ liệu nằm trên thiết bị, hãy sao lưu định kỳ. Ứng dụng không phải lời khuyên tài chính.

## Từ khóa (iOS, ≤ 100 ký tự) — gợi ý
quản lý chi tiêu,sổ thu chi,ngân sách,tiết kiệm,tài chính cá nhân,theo dõi nợ,mục tiêu

## Ghi chú phát hành (What's new) — mẫu
- Phiên bản đầu tiên. **[CẦN ĐIỀN]**

## Ảnh chụp màn hình (đề xuất 5–8)
Tổng quan · Thêm giao dịch · Ngân sách · Báo cáo (biểu đồ) · Mục tiêu · Tài sản ròng · Chế độ tối. Dùng dữ liệu mẫu, **không** dùng dữ liệu thật.

## Xếp hạng độ tuổi
Đề xuất ở mức thấp (không có nội dung nhạy cảm, không mạng xã hội, không mua hàng ngẫu nhiên). **[Xác nhận qua bảng câu hỏi của từng cửa hàng; chốt độ tuổi tối thiểu trong Điều khoản]**

## Quyền ứng dụng yêu cầu
| Quyền | Lý do |
|---|---|
| Face ID (iOS) — chuỗi: "Dùng Face ID để mở khóa ứng dụng." | Mở khóa tùy chọn |
| Sinh trắc (Android) | Mở khóa tùy chọn |
Không yêu cầu vị trí, danh bạ, camera, micro, ảnh. Chọn tệp khôi phục dùng bộ chọn tệp của hệ thống, không cần quyền thư viện.

## Khai báo quyền riêng tư
**Apple (Privacy Nutrition Label)** và **Google (Data safety)** — theo hành vi hiện tại:
| Dữ liệu | Thu thập? | Ghi chú |
|---|---|---|
| Email | Chỉ khi dùng quên mật khẩu (gửi tới dịch vụ email) | Chức năng ứng dụng; không dùng quảng cáo/theo dõi |
| Dữ liệu tài chính | Không rời khỏi thiết bị ở phiên bản này | Lưu cục bộ |
| Định danh thiết bị, vị trí, ảnh, danh bạ, sử dụng | Không | |
| Theo dõi (tracking) | Không | |
**[Cập nhật ngay nếu thêm analytics/crash report/đồng bộ; khai báo sai là lý do bị gỡ ứng dụng]**
Mã hóa khi truyền: có (https tới dịch vụ gửi mã). Xóa dữ liệu: người dùng xuất/xóa tài khoản trong ứng dụng (xem [data-policy.md](data-policy.md)).

## Tài liệu xét duyệt
- Tài khoản dùng thử cho người xét duyệt (đã Onboarding sẵn, có dữ liệu mẫu): **[CẦN TẠO]**. Lưu ý quên mật khẩu cần dịch vụ OTP chạy thật.
- Ghi chú xét duyệt: ứng dụng offline-first, lưu cục bộ; Premium chưa bán (nếu đúng).

## Trước khi nộp
Đi qua [release-runbook.md](release-runbook.md) mục 2 và [device-test-checklist.md](device-test-checklist.md).
