# Bảo mật: mô hình đe dọa và rủi ro đã biết

Phạm vi: bản local hiện tại (chưa có backend). Cập nhật khi nối hạ tầng.

## Tài sản cần bảo vệ
Dữ liệu tài chính cá nhân (số dư, giao dịch, tài sản/nợ), thông tin đăng nhập, tệp sao lưu/xuất.

## Đã có
| Lớp | Biện pháp |
|---|---|
| Mật khẩu | Băm PBKDF2-SHA256 (100.000 vòng trên thiết bị, cấu hình), không lưu bản rõ; chính sách tối thiểu 8 ký tự gồm chữ và số; không dùng lại 3 mật khẩu gần nhất |
| Đăng nhập | Khóa tạm 15 phút sau 5 lần sai (cấu hình); thông báo không lộ email có tồn tại |
| Đặt lại mật khẩu | Mã 6 số hết hạn 10 phút, tối đa 5 lần sai, dùng một lần, lưu dạng băm, chờ 60 giây mới gửi lại; email lạ nhận phản hồi giống nhau |
| Phiên | Lưu trong SecureStore (Keychain/Keystore); mở khóa bằng Face ID/vân tay tùy chọn |
| Quyền riêng tư | Ẩn số dư (lưu bền); che nội dung khi app rời tiền cảnh (`privacyMask`) |
| Dữ liệu | Truy vấn luôn ràng buộc `user_id`; xóa mềm; ghi nhiều bảng trong một giao dịch DB |
| Sao lưu | Bản xuất không chứa mật khẩu/băm; khôi phục từ chối dữ liệu thuộc người khác và là nguyên tử |
| Đầu vào | Khôi phục kiểm tra kiểu, số nguyên, tham chiếu; xuất CSV chặn công thức (formula injection) |
| Gửi mã | Chỉ https (trừ localhost khi dev); production thiếu cấu hình thì không lộ mã |

## Rủi ro đã biết (cần quyết định trước/sau phát hành)
| # | Rủi ro | Mức | Ghi chú / hướng xử lý |
|---|---|---|---|
| R1 | Mã đặt lại do **thiết bị** sinh và kiểm tra: người kiểm soát máy đã mở khóa vẫn đặt lại được mật khẩu | Cao nếu mất máy | Chấp nhận ở bản local. Khi có backend: server sinh, gửi, kiểm tra mã (đổi `createResetSender` thành cổng server) |
| R2 | CSDL SQLite và tệp xuất **không mã hóa ở mức ứng dụng** (chỉ nhờ mã hóa của hệ điều hành) | Trung bình | Cân nhắc SQLCipher/khóa trong Keystore; nhắc người dùng đặt khóa màn hình |
| R3 | Khóa đăng nhập sai nằm trong CSDL cục bộ: xóa dữ liệu app là gỡ được khóa | Thấp | Vốn cần quyền trên máy; server sẽ khóa đúng nghĩa |
| R4 | 100.000 vòng PBKDF2 thấp hơn khuyến nghị hiện đại cho máy chủ (cao hơn nhiều) | Thấp–TB | Giới hạn do hiệu năng JS trên thiết bị; tăng khi đo được trên máy thật; cấu hình `passwordHashIterations` |
| R5 | Tệp sao lưu JSON không mã hóa, đi qua bảng chia sẻ hệ thống | Trung bình | Cảnh báo người dùng khi xuất; cân nhắc mã hóa bằng mật khẩu |
| R6 | Dịch vụ OTP (khi có) bị lạm dụng gửi thư rác | Trung bình | Dịch vụ phải giới hạn tần suất theo email/IP/thiết bị; xem [api-reset-code.md](api-reset-code.md) |
| R7 | Ảnh chụp màn hình/ghi hình, lớp che trên iOS khi mở hộp thoại Face ID thoáng hiện | Thấp | Cần thử máy thật (D-38) |
| R8 | `premiumMock` bật: ai cũng có tính năng Premium | Kinh doanh | Tắt khi nối thanh toán |

## Việc cần làm khi có backend
Xác thực và phiên phía server (token ngắn hạn, làm mới), băm mật khẩu phía server (Argon2id/PBKDF2 cao), OTP do server sở hữu, giới hạn tần suất, nhật ký bảo mật, mã hóa dữ liệu khi lưu trữ, sao lưu máy chủ, kiểm thử xâm nhập.

## Báo cáo lỗ hổng
Quy trình tiếp nhận: **[CẦN ĐIỀN: email bảo mật, thời hạn phản hồi]**.
