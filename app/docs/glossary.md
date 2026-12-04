# Thuật ngữ

Tên gọi trong ứng dụng và ý nghĩa nghiệp vụ. Mã kiểu/biến ghi trong ngoặc khi hữu ích.

## Tiền và tính toán
| Thuật ngữ | Nghĩa |
|---|---|
| **Đơn vị nhỏ nhất** (`*_minor`) | Cách lưu tiền bằng số nguyên: VND = đồng, USD = cent. Tránh sai số số thực |
| **Tiền tệ gốc** (`baseCurrency`) | Tiền dùng để cộng tổng (mặc định VND) |
| **Tỷ giá** (`fx_rates`) | Quy đổi giữa hai tiền tệ tại một ngày; quá `fxStaleAfterDays` ngày bị coi là lỗi thời |
| **Số dư tài khoản** | Số dư ban đầu cộng mọi giao dịch còn hiệu lực; không lưu riêng mà tính ra |
| **Số dư cho phép âm** (`allowNegative`) | Tùy chọn của tài khoản |

## Giao dịch
| Thuật ngữ | Nghĩa |
|---|---|
| **Chi** (expense) / **Thu** (income) | Tiền ra/vào một tài khoản, có danh mục |
| **Chuyển khoản** (transfer) | Chuyển giữa hai tài khoản của bạn; có thể có phí; **không** tính vào thu/chi báo cáo |
| **Điều chỉnh số dư** (adjustment) | Đưa số dư về giá trị thực tế, kèm lý do |
| **Hoàn tiền** (refund) | Giảm chi phí; gắn với giao dịch chi gốc; tính vào kỳ **ngày hoàn** (D-02); không phải thu nhập (D-03) |
| **Trả nợ** (debt_repayment) | Giao dịch trả gốc cho một khoản nợ; làm giảm dư nợ |
| **Xóa mềm** | Giao dịch bị ẩn nhưng còn dữ liệu, khôi phục được |
| **Khóa chống trùng** (`idempotencyKey`) | Bấm lặp/thử lại không tạo giao dịch thứ hai |
| **Giao dịch định kỳ** | Quy tắc tự sinh giao dịch theo chu kỳ (tần suất, khoảng, chế độ tự ghi hoặc xác nhận) |
| **Lần đến hạn** (occurrence) | Một lần của quy tắc định kỳ: chờ xác nhận, đã ghi, bỏ qua, lỗi |

## Kế hoạch tài chính
| Thuật ngữ | Nghĩa |
|---|---|
| **Ngân sách** | Hạn mức chi theo tháng, tổng hoặc theo danh mục; cảnh báo ở 80% và 100% (cấu hình) |
| **Mục tiêu** | Số tiền cần tiết kiệm, có mốc phần trăm; **đóng góp** làm tăng số đã có; trạng thái đang làm/tạm dừng/hoàn thành/lưu trữ |
| **Hủy đóng góp** | Đánh dấu hủy, không xóa; số đã có giảm tương ứng (không âm) |
| **Dự báo dòng tiền** | Ước số dư tương lai theo tầm nhìn (30/60/90 ngày) từ giao dịch định kỳ, ngân sách còn lại hoặc chi tiêu trung bình |

## Tài sản và nợ
| Thuật ngữ | Nghĩa |
|---|---|
| **Tài sản** | Thứ có giá trị (nhà, xe, vàng, chứng khoán…); giá trị hiện tại là lần **định giá** mới nhất |
| **Khoản nợ** | Số còn nợ (**dư nợ**), lãi suất năm, hạn, trạng thái đang nợ/đã tất toán |
| **Tài sản ròng** (net worth) | Tổng tài sản trừ tổng nợ (cộng số dư tài khoản theo tiền tệ gốc) |
| **Lịch trả nợ ước tính** | Mặc định niên kim (trả đều); tùy chọn gốc đều (D-04) |
| **Lưu trữ khoản nợ** | Chỉ ẩn khỏi danh sách; dư nợ còn lại vẫn tính vào tài sản ròng |

## Báo cáo
| Thuật ngữ | Nghĩa |
|---|---|
| **Kỳ** | Tháng, Quý, Năm hoặc khoảng ngày tùy chọn |
| **Kỳ trước** | Kỳ cùng loại ngay trước để so sánh |
| **Chi ròng** | Chi trừ hoàn tiền |
| **Bộ lọc tài khoản** | Giới hạn báo cáo vào một tài khoản; chuyển khoản không tính |
| **Xem giao dịch theo danh mục** (drill-down) | Từ biểu đồ danh mục mở danh sách giao dịch tạo nên con số |

## Gia đình
| Thuật ngữ | Nghĩa |
|---|---|
| **Nhóm gia đình** | Tập người dùng chia sẻ; có đúng một **chủ** (owner) |
| **Vai trò** | owner / member / viewer; quyền định nghĩa ở cấu hình `rolePermissions` |
| **Chia sẻ chỉ đọc** | Thành viên thấy số dư và 5 giao dịch gần nhất của tài khoản được chia sẻ (D-41) |

## Tài khoản và dữ liệu
| Thuật ngữ | Nghĩa |
|---|---|
| **Khóa tạm** | Đăng nhập bị chặn 15 phút sau 5 lần sai |
| **Mã xác minh** | Mã 6 số đặt lại mật khẩu, hiệu lực 10 phút |
| **Xuất / Khôi phục** | Lưu/nạp bản sao lưu JSON; khôi phục **gộp** theo mã, không ghi đè |
| **Xóa tài khoản** | Thực chất là vô hiệu hóa: ẩn danh email, xóa băm mật khẩu |
| **Migration** | Bước nâng lược đồ CSDL; chỉ tiến, chỉ cộng thêm |
| **Cờ tính năng** (`featureFlags`) | Bật/tắt tính năng bằng cấu hình |
| **BR / D-xx / AUD-xx** | Quy tắc nghiệp vụ trong tài liệu BA / giả định trong DEVIATIONS / hạng mục rà soát sản phẩm |
| **Gói Free / Premium** | Hai mức giới hạn trong `plans`; hiện Premium là mô phỏng (`premiumMock`) |
