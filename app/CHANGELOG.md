# Changelog

## [Unreleased]

### Fixed
- "Hôm nay" không còn lệch theo UTC trên thiết bị (người ở UTC+7 từ 0h–7h không bị báo ngày tương lai).

### Changed
- Báo cáo: chọn tháng và so sánh với tháng trước.
- Ô ngày ở Thêm giao dịch nhập theo DD/MM/YYYY (có kiểm tra ngày thật).

### Added
- Ngoại tệ: chọn tiền tệ khi tạo tài khoản; màn Tỷ giá (nhập tay) từ Hồ sơ; `LedgerService.setManualRate`.
- `Clock.today` để dùng ngày theo múi giờ người dùng.
- Màn Sửa giao dịch (bấm vào dòng ở Hoạt động).

### Added (giai đoạn 3 — màn hình, lát cắt đầu tiên)
- Ứng dụng Expo (mobile): đăng ký/đăng nhập, mở khóa Face ID/vân tay, Trang chủ, Hoạt động (xóa mềm + hoàn tác), Thêm giao dịch (chi/thu/chuyển + phí), Báo cáo theo danh mục, Hồ sơ, quản lý tài khoản.
- Thành phần giao diện dùng chung với các trạng thái tải/trống/lỗi/offline/không có quyền; theme sáng/tối từ design token.
- Hàm băm mật khẩu cho React Native tương thích bản WebCrypto; `npm run check` nay gồm typecheck mobile.

### Thêm
- Lớp domain thuần (`app/domain`): tiền tệ số nguyên và quy đổi tỷ giá, số dư tài khoản, kiểm tra giao dịch (thu, chi, chuyển, hoàn tiền, điều chỉnh, trả nợ gốc), báo cáo, ngân sách, Net Worth, mục tiêu.
- Giai đoạn 2 sản phẩm trong domain: giao dịch định kỳ, đa tiền tệ, dự báo dòng tiền, quyền và lời mời gia đình, lịch trả nợ ước tính.
- Cấu hình động (`app/config`) và kho chuỗi i18n (`app/i18n`).
- Lớp dữ liệu cục bộ (`app/data`): lược đồ SQL có migration, kho dữ liệu tách theo người dùng, chống ghi trùng khi thử lại, sửa/xóa mềm/khôi phục giao dịch, điều chỉnh số dư, trả nợ, giao dịch định kỳ, đăng ký và đăng nhập email + mật khẩu.
