# DEVIATIONS và giả định cần chủ sản phẩm duyệt

Ghi lại mọi chỗ lệch tài liệu BA/thiết kế hoặc phải chọn khi tài liệu chưa nói rõ.

| # | Nội dung | Lý do | Ảnh hưởng | Trạng thái |
|---|---|---|---|---|
| D-01 | Công nghệ: monorepo `app/*`, chạy local (lưu cục bộ) giai đoạn đầu, nối hạ tầng khi chuẩn bị phát hành. Lớp domain độc lập hạ tầng. | Yêu cầu của chủ sản phẩm 04/12/2026. Tài liệu BA chốt PostgreSQL (§10) nên hạ tầng sau này dự kiến là backend + PostgreSQL. | Lớp dữ liệu qua interface để thay bằng API sau. | Đã chốt |
| D-02 | Hoàn tiền giảm chi phí ở kỳ của **ngày hoàn**, không phải kỳ của giao dịch gốc. | BA (TXN-BR-025, REP-BR-011) chưa nói kỳ nào. | Hoàn khác tháng với giao dịch gốc: tháng gốc giữ nguyên chi phí, tháng hoàn giảm. | Chờ duyệt |
| D-03 | Hoàn tiền không phải thu nhập (không vào Income). | BA: "không mặc định xem là thu nhập thông thường". | Báo cáo thu nhập không gồm hoàn tiền. | Theo BA |
| D-04 | Lịch trả nợ ước tính mặc định phương pháp **niên kim** (trả đều), có tùy chọn gốc đều. | BA (LIA-BR-015) chỉ nói tách gốc và lãi theo lãi suất đã nhập. | Số liệu lịch trả khác nhau theo phương pháp. | Chờ duyệt |
| D-05 | Dự báo: bật cả "ngân sách còn lại" và "chi tiêu trung bình" thì lấy mức **lớn hơn** mỗi ngày. Ngân sách còn lại chia đều các ngày còn lại trong tháng. | BA (FCS-BR-002) chưa nói cách kết hợp. | Tránh cộng trùng; dự báo thận trọng. | Chờ duyệt |
| D-06 | Tiếp tục quy tắc định kỳ sau tạm dừng không bù các lần bị lỡ trong lúc dừng. | BA (REC-BR-006) chưa nói. | Người dùng không bị sinh hàng loạt giao dịch cũ. | Chờ duyệt |
| D-07 | Tiền lưu dạng số nguyên theo đơn vị nhỏ nhất (VND: đồng; USD: cent), quy đổi tỷ giá bằng bigint. | GBR-004 cấm số thực. | Cột tiền dùng kiểu số nguyên 64 bit khi lên PostgreSQL. | Theo BA |
| D-08 | Chuỗi hiển thị do AI viết gắn `pending: true` trong `app/i18n`. | Quy trình duyệt chữ. | Cần duyệt trước phát hành. | Chờ duyệt |
| D-09 | Sửa/xóa một giao dịch làm số dư tài khoản (không cho âm) rơi xuống dưới 0 **không bị chặn** ở bước xóa; chỉ kiểm tra khi ghi mới hoặc sửa chính giao dịch đó. | BA (TXN-EC-007) chỉ nói chặn khi chuyển/chi vượt số dư. | Có thể xuất hiện số dư âm sau khi xóa khoản thu cũ. Cần quyết định: chặn xóa hay chỉ cảnh báo. | Chờ quyết |
| D-10 | Chưa nạp danh mục mặc định (ngoại trừ ý "Chưa phân loại" mà BA nói là có thể có). | Không bịa danh mục; BA chưa liệt kê danh sách chính thức. | Cần danh sách danh mục mặc định từ chủ sản phẩm. | Cần dữ liệu |
| D-11 | Mật khẩu: tối thiểu 8 ký tự, gồm chữ và số (lấy từ chữ trên màn Đăng ký), đặt trong cấu hình. Băm PBKDF2-SHA256, 210.000 vòng (cấu hình). | BA chỉ nói "hash bằng thuật toán phù hợp". | Trên React Native cần bản băm riêng cùng giao diện `PasswordHasher`. | Chờ duyệt |
| D-12 | Chưa có khóa tài khoản sau nhiều lần đăng nhập sai và chưa có đặt lại mật khẩu qua email (cần backend gửi mail). | Giai đoạn local không có máy chủ. | Làm khi nối hạ tầng. | Hoãn |
| D-13 | Cột `deleted_at` trên bảng nghiệp vụ; nhật ký thay đổi giao dịch ghi vào `audit_log` (trước/sau dạng JSON). | TXN-BR-017, TXN-EC-020. | Nhật ký chưa phủ các thực thể khác (tài khoản, ngân sách…). | Chờ duyệt |

## Giai đoạn 3 (màn hình)
- D-14: Mới làm lát cắt đầu (xác thực, Trang chủ, Hoạt động, Thêm giao dịch, Báo cáo theo danh mục, Hồ sơ, Tài khoản). Chưa làm: Ngân sách, Mục tiêu, Tài sản/Nợ, Giao dịch định kỳ, Dự báo, Gia đình, Premium (cờ mô phỏng) — dịch vụ/logic đã có ở giai đoạn 1–2, còn thiếu màn.
- D-15: (đã xử lý) Báo cáo chọn được tháng (không xem tháng tương lai) và so sánh với tháng liền trước; chưa có so sánh theo khoảng tùy chọn hay theo quý/năm.
- D-16: Thêm giao dịch: ngày nhập gõ tay DD/MM/YYYY (đã đổi theo yêu cầu; chưa có bộ chọn ngày dạng lịch); chưa tạo ngoại tệ/tỷ giá trên UI.
- D-17: Do chưa có danh mục mặc định (D-10), người dùng tự nhập tên danh mục lần đầu ngay trong màn Thêm giao dịch.
- D-18: Số vòng băm mật khẩu trên thiết bị đặt 100.000 (qua cấu hình runtime) để mở app không chậm; cần đo trên máy thật rồi chốt.
- D-19: Chưa có lớp offline/đồng bộ: dữ liệu chỉ ở máy; trạng thái `offline` có sẵn trong UI nhưng chưa được kích hoạt tới khi nối hạ tầng.
- D-20: Sửa giao dịch trên UI chỉ cho số tiền, ngày, ghi chú, danh mục (chi/thu); không đổi tài khoản hoặc loại; hoàn tiền, điều chỉnh, trả nợ chỉ xóa/khôi phục. Cần anh xác nhận có muốn đổi tài khoản khi sửa không.
- D-21: Sửa lỗi múi giờ: "hôm nay" của dịch vụ trước đây lấy theo UTC; nay thiết bị truyền ngày địa phương qua `Clock.today` (GEC-009). Không truyền thì vẫn dùng UTC (mặc định cũ).
- D-22: Tỷ giá chỉ nhập tay về tiền tệ gốc; tỷ giá tự động cần hạ tầng nên để lúc publish.

## Ngân sách và Mục tiêu
- D-23: Ngân sách chỉ tính theo tiền tệ gốc; chưa có sao chép/chuyển dư sang tháng sau; cho đặt ngân sách tháng tương lai; lối vào qua Hồ sơ (chưa có thẻ tóm tắt trên Trang chủ).
- D-24: Mục tiêu: đóng góp chưa sửa/xóa được trên UI (chỉ cộng dồn); mốc phần trăm lấy từ cấu hình `goalMilestonesPct` (mặc định 25/50/75/100, cần anh xác nhận); mục tiêu tạm dừng không nhận đóng góp, mục tiêu đã lưu trữ chỉ khôi phục; chưa liên kết mục tiêu với tài khoản cụ thể.
- D-25: Ngưỡng cảnh báo ngân sách dùng cấu hình `budgetWarnThresholds` (mặc định 80% và 100%): màn hình hiển thị "gần chạm" từ ngưỡng thấp nhất, "đã vượt" từ ngưỡng cao nhất; chưa gửi thông báo đẩy (cần hạ tầng).

## Tài sản, Nợ, Giao dịch định kỳ
- D-26: Loại tài sản (5) và loại khoản nợ (5) theo canvas, đọc từ cấu hình `assetTypes`/`liabilityTypes`; nhãn ở chuỗi i18n `asset.type.*`/`liability.type.*` (chờ duyệt). Thêm loại mới chỉ cần sửa cấu hình và chuỗi.
- D-27: Migration v3 thêm bảng lịch sử định giá (`asset_valuations`), lịch sử dư nợ (`liability_changes`) và cột `liabilities.archived`. Lưu trữ khoản nợ chỉ là cờ ẩn (dư nợ vẫn tính vào Tài sản ròng, NW-BR-012); lưu trữ tài sản = ngừng sở hữu (không tính, NW-BR-011).
- D-28: Giá trị tài sản hiện tại = lần định giá có ngày hiệu lực mới nhất; nhập bù ngày cũ chỉ vào lịch sử. Cập nhật dư nợ bắt buộc có lý do và không tạo giao dịch thu chi.
- D-29: Trả nợ yêu cầu tài khoản trả cùng tiền tệ với khoản nợ (trả chéo tiền tệ chưa hỗ trợ); đã bổ sung kiểm tra trong `repayDebt`.
- D-30: Gói đang áp dụng suy từ cờ `premiumMock` (bật = Premium, 50 quy tắc; tắt = Free, 5 quy tắc); chưa nối thanh toán thật. Số quy tắc đã kết thúc không tính vào giới hạn.
- D-31: Quy tắc định kỳ có ngày bắt đầu ở quá khứ sẽ sinh các lần đã qua ở trạng thái chờ xác nhận (UI có cảnh báo). Sửa quy tắc cho đổi cả loại/tài khoản nhưng chỉ áp dụng lần sau. Lịch trả nợ chỉ có phương pháp niên kim (D-04), số kỳ mặc định từ `defaultScheduleMonths` (12).
- D-32: Chưa làm: biểu đồ lịch sử giá/dư nợ (hiện là danh sách), sửa/xóa bản ghi lịch sử, thông báo nhắc đến hạn (cần hạ tầng), Dự báo, Gia đình, Premium thật.


## Hoàn thiện MVP, Dự báo, Premium, Gia đình, Cài đặt (giai đoạn 5–7)
- D-33: Dự báo: tổng chỉ gộp tài khoản tiền tệ gốc (ngoại tệ được đếm và ghi chú "chưa gồm"); ngân sách còn lại và chi tiêu trung bình áp cho TỔNG để không nhân lên theo từng tài khoản; cảnh báo số dư âm theo từng tài khoản chỉ dựa trên các khoản định kỳ đã biết (chưa tính chi tiêu ước tính). Tầm nhìn (30/60/90 ngày) và cửa sổ lịch sử (90 ngày) lấy từ cấu hình `forecastHorizonDays`, `forecastHistoryWindowDays`. Màn Dự báo dùng danh sách theo tuần, chưa có biểu đồ đường.
- D-34: Gia đình (migration v4: nhóm, thành viên, lời mời, tài khoản chia sẻ) chạy cục bộ: "thành viên khác" là tài khoản khác trên cùng thiết bị, nhận lời mời bằng cách đăng nhập đúng email. Chia sẻ thật giữa thiết bị cần backend (chưa làm). Màn Gia đình chỉ hiện TÊN tài khoản chia sẻ của người khác; chưa gộp số dư/giao dịch chung vào Trang chủ, Báo cáo, Ngân sách, Mục tiêu chung (canvas 20.3–20.5 chưa làm). Thu hồi lời mời lưu trạng thái "đã từ chối". Giới hạn thành viên tính cả lời mời còn hiệu lực và theo gói của người dùng hiện tại (mock Premium).
- D-35: Lịch sử Tài sản ròng dựng lại theo cuối tháng: tài sản đã ngừng sở hữu bị loại khỏi mọi mốc (chưa lưu ngày bán); tài khoản tính từ ngày tạo; tài sản/nợ tính từ bản ghi định giá/dư nợ đầu tiên. Số tháng từ cấu hình `netWorthHistoryMonths` (6).
- D-36: Danh mục: tên không trùng (không phân biệt hoa/thường) trong cùng loại, chỉ xét danh mục chưa lưu trữ; khôi phục danh mục bị chặn nếu trùng tên. Sửa tài khoản: không tắt "cho phép số dư âm" khi số dư đang âm. Hoàn tiền trên UI: chọn giao dịch chi gốc (còn hoàn được > 0, tối đa 10 gần nhất) hoặc không liên kết (bắt buộc danh mục).
- D-37: Premium chỉ hiển thị so sánh gói, mức dùng và thông báo thử nghiệm; không có nút mua/khôi phục/hủy (cần cửa hàng ứng dụng). Cài đặt: giao diện theo hệ thống/sáng/tối lưu ở SecureStore; Đổi mật khẩu dùng `AuthService.changePassword`. Chưa làm: quản lý thiết bị, xuất dữ liệu, xóa tài khoản, thông báo, onboarding nhiều bước (Trang chủ trống đã dẫn tới tạo tài khoản đầu tiên), Smart Finance.
