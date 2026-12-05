# Roadmap và backlog

Nguồn: DEVIATIONS, CHANGELOG, các hạng mục "chưa làm" trong quá trình phát triển. Ưu tiên là **đề xuất**, anh chốt.

## Đã xong (đến 04/12/2026)
Xác thực đầy đủ (khóa tạm, lịch sử mật khẩu, quên mật khẩu), Onboarding, giao dịch (6 loại), tài khoản, danh mục, ngân sách, mục tiêu, tài sản/nợ, định kỳ, dự báo, ngoại tệ, gia đình chỉ đọc, báo cáo (bộ lọc, biểu đồ, xuất CSV/PDF), khôi phục sao lưu, gửi mã cấu hình được, điều hướng theo design.

> Độ khớp giao diện với canvas và các phần chưa làm theo từng màn: xem [canvas-fidelity.md](canvas-fidelity.md).

## P0 — Trước khi phát hành
| Việc | Ghi chú |
|---|---|
| Dựng dịch vụ email/OTP và đặt `EXPO_PUBLIC_RESET_DELIVERY_URL` | [api-reset-code.md](api-reset-code.md), [release-runbook.md](release-runbook.md) |
| Kiểm thử trên máy thật | [device-test-checklist.md](device-test-checklist.md) |
| Chốt định danh app, tài khoản cửa hàng, tài sản cửa hàng | Thay `vn.example.pfm` |
| Chính sách quyền riêng tư, điều khoản (luật sư duyệt) | [legal/](legal/) |
| Duyệt chuỗi i18n mới (`pending: true`) | D-08 |
| Duyệt các số em tự chọn | Khóa 5 lần/15 phút, lịch sử 3 mật khẩu, xuất Free 3 lần/tháng (D-55, D-56) |
| Chốt `premiumMock` | Có thanh toán thật hay mô tả rõ ở cửa hàng |

## P1 — Ngay sau phát hành
| Việc | Ghi chú |
|---|---|
| Crash/analytics có đồng ý của người dùng | Cập nhật [data-policy.md](data-policy.md) |
| Sao lưu đầy đủ hơn | Bản xuất thêm ngân sách/mục tiêu/quy tắc/danh mục đã xóa mềm (D-60) |
| Mã hóa tệp sao lưu bằng mật khẩu; cân nhắc mã hóa CSDL | [security.md](security.md) R2, R5 |
| Nhắc sao lưu định kỳ | Tránh mất dữ liệu khi mất máy |
| Bộ chọn ngày dạng lịch | D-16 |
| Trang lịch sử đóng góp mục tiêu, sửa/xóa lịch sử định giá và dư nợ đầy đủ | D-42, D-43 |
| Biểu đồ đường/chạm xem giá trị | D-44 |
| Remote config để đổi cấu hình không cần build lại | Cờ `premiumMock`, URL OTP |
| Loại tài khoản "Thẻ tín dụng" riêng: hạn mức, ngày sao kê, ngày đến hạn thanh toán, nhắc trả | Hiện chỉ là tài khoản ngân hàng bật "cho phép âm" (D-67); **chưa làm, chờ quyết định sản phẩm** |
| Gộp danh mục (chuyển giao dịch, định kỳ, ngân sách từ danh mục A sang B) | D-68; **chưa làm, chờ quyết định sản phẩm** |
| Quy đổi theo tỷ giá tại ngày giao dịch (báo cáo kỳ cũ ổn định khi đổi tỷ giá); dự báo gồm cả ngoại tệ | D-69; **chưa làm, chờ quyết định sản phẩm** |

## P2 — Cần backend
| Việc | Ghi chú |
|---|---|
| Backend + PostgreSQL, đồng bộ nhiều thiết bị | ADR-01; thay `SqlDriver` |
| Xác thực/OTP do server sở hữu | [security.md](security.md) R1 |
| Thanh toán và gói Premium thật | Tắt `premiumMock` |
| Gia đình: ghi giao dịch vào tài khoản chung, ngân sách/mục tiêu chung | D-41 |
| Chính sách xóa vĩnh viễn theo thời hạn | [data-policy.md](data-policy.md) P1 |
| Phân trang truy vấn ở tầng dữ liệu | D-45 |

## P3 — Giai đoạn 3 (Smart Finance)
Chưa bắt đầu và **chỉ làm khi anh yêu cầu** (canvas Phase 3).

## Tồn đọng kỹ thuật
Màn dán tệp lớn đọc hết vào bộ nhớ (D-60); nhật ký thay đổi chưa phủ mọi thực thể (D-13); mục "Chưa làm" trong DEVIATIONS D-14 cần rà lại.


## Việc chưa làm sau D-90 (ghi 2026-12-05)
- **LIA-13 — nhắc trả nợ định kỳ** (giai đoạn riêng, làm sau khi commit D-89/D-90). Quy tắc định kỳ hiện chỉ có loại thu/chi; tạo quy tắc chi cho khoản nợ sẽ trừ tài khoản mà không giảm dư nợ, làm Tài sản ròng sai. Cần: loại quy tắc "trả nợ" gắn khoản nợ (cột bảng dữ liệu mới, migration), xác nhận kỳ tạo giao dịch trả nợ biết tách gốc/lãi, form tạo quy tắc từ màn Lịch trả nợ, danh sách và dự báo hiểu loại mới, khôi phục từ bản sao lưu. Số tiền gợi ý lấy từ kỳ đầu của lịch ước tính, chế độ mặc định "hỏi trước".
- **Ô "Phí tất toán sớm" ở form Thêm khoản nợ**: hiện chỉ có ở form Sửa.
- **ACT-08 — lịch sử thay đổi giao dịch**: hoãn; cần bảng nhật ký mỗi lần sửa (chỉ ghi từ lúc bật, không dựng lại dữ liệu cũ).
- **SET-03 — danh sách thiết bị/phiên đăng nhập**: hoãn đến khi có backend (server quản lý phiên).
- **Cần bạn quyết định:** GOAL-11, CUR-08, JPY/KRW/SGD, số giới hạn gói Free (ACC-03, BUD-02b), kỳ/ngưỡng ngân sách theo từng khoản, SET-02 (điện thoại, ảnh đại diện), giá và điều khoản c13, văn bản pháp lý.
- **Chưa kiểm:** chụp màn hình sáng/tối cho các màn mới của D-89/D-90; rà bản tối và biến thể B/C của c02, c15, c16, c21.
