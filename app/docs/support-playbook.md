# Cẩm nang hỗ trợ người dùng

Mẫu trả lời cho tình huống hay gặp. Giọng văn thân thiện, ngắn gọn, không yêu cầu người dùng gửi mật khẩu hay mã xác minh. Nhân viên hỗ trợ **không bao giờ** hỏi mật khẩu, mã OTP; không có cách đặt lại mật khẩu thay người dùng (dữ liệu nằm trên máy họ).

## Tra nhanh
| Tình huống | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Quên mật khẩu | — | Hướng dẫn Quên mật khẩu (mã 6 số, hiệu lực 10 phút) |
| Không nhận email mã | Thư rác, sai email, chờ chưa đủ 60 giây, dịch vụ gửi lỗi | Kiểm tra thư rác/email; gửi lại sau 60 giây; nếu nhiều người cùng báo → kiểm tra dịch vụ OTP (sự cố S2) |
| Bị khóa đăng nhập | 5 lần sai liên tiếp → khóa 15 phút | Chờ hoặc đặt lại mật khẩu để mở khóa |
| Mật khẩu mới bị từ chối "dùng lại" | Trùng 3 mật khẩu gần nhất | Chọn mật khẩu khác |
| Mất dữ liệu sau đổi máy/cài lại | Dữ liệu chỉ ở máy cũ | Có tệp sao lưu → Khôi phục; không có → không khôi phục được (nói rõ, nhẹ nhàng) |
| Khôi phục báo "không phải bản sao lưu" | Chọn nhầm tệp | Chọn tệp `.json` do ứng dụng xuất |
| Khôi phục báo "phiên bản mới hơn" | Tệp từ bản app mới | Cập nhật ứng dụng |
| Khôi phục báo "bị hỏng" | Tệp bị cắt/chỉnh sửa | Dùng tệp gốc; không thay đổi gì trên máy |
| Khôi phục báo "dữ liệu thuộc tài khoản khác" | Tệp từ máy/tài khoản khác cùng mã bản ghi trên máy này | Khôi phục trên máy sạch hoặc tài khoản mới |
| Số dư "sai" | Giao dịch đã xóa, ngoại tệ, hoặc điều chỉnh | Xem Hoạt động (cả giao dịch đã xóa), tỷ giá, điều chỉnh số dư |
| Báo cáo xuất CSV lỗi dấu | Phần mềm đọc sai mã hóa | Mở bằng Excel/Google Sheets với UTF-8 |
| Hết lượt xuất tháng này | Gói Miễn phí 3 lần/tháng | Chờ sang tháng hoặc nâng gói (khi có) |
| Không bật được Face ID | Chưa đăng ký sinh trắc trong hệ thống | Cài Face ID/vân tay trong cài đặt máy |
| Chữ/hiển thị lạ trên Android | Lỗi font | Cập nhật bản mới; báo kèm model máy, phiên bản Android |

## Mẫu trả lời

**Mất dữ liệu do đổi máy (chưa sao lưu)**
> Rất tiếc về chuyện này. PFM lưu dữ liệu trực tiếp trên điện thoại của bạn và chúng tôi không giữ bản sao, nên nếu chưa có tệp sao lưu thì chúng tôi chưa thể khôi phục. Nếu bạn còn máy cũ, hãy vào Cài đặt → Hiển thị, bảo mật và dữ liệu → Xuất dữ liệu của tôi, rồi trên máy mới vào Cài đặt → Hiển thị, bảo mật và dữ liệu → Khôi phục từ bản sao lưu. Từ giờ bạn nên xuất sao lưu định kỳ.

**Không nhận email mã**
> Bạn kiểm tra giúp thư rác và địa chỉ email đã nhập. Chờ 60 giây rồi bấm Gửi lại mã. Vì bảo mật, ứng dụng không cho biết email có tồn tại hay không. Nếu vẫn không nhận được, hãy cho chúng tôi biết thời điểm bạn thử và nhà cung cấp email của bạn.

**Bị khóa đăng nhập**
> Sau 5 lần nhập sai, đăng nhập tạm khóa 15 phút để bảo vệ tài khoản. Bạn có thể chờ hoặc dùng Quên mật khẩu để đặt lại và mở khóa ngay.

## Thu thập thông tin khi báo lỗi
Phiên bản app, model máy, phiên bản hệ điều hành, các bước tái hiện, ảnh chụp màn hình **đã che số tiền nhạy cảm**. Không xin tệp sao lưu trừ khi thật cần và đã được người dùng đồng ý.

## Leo thang
- Nhiều người báo cùng lỗi, lỗi tính sai tiền, mất dữ liệu diện rộng, nghi lộ dữ liệu → [incident-response.md](incident-response.md).
- Yêu cầu quyền dữ liệu cá nhân (truy cập, xóa) → [data-policy.md](data-policy.md), chuyển pháp lý.
