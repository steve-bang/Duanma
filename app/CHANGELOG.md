# Changelog

## [Unreleased]

### Added (D-91)
- Trả nợ định kỳ (LIA-13): quy tắc loại `debt`, xác nhận tách gốc/lãi và giảm dư nợ; tạo từ màn Lịch trả nợ; migration 15; nhãn "Trả nợ" ở danh sách định kỳ; ô phí tất toán sớm ở form Thêm khoản nợ.

### Added (D-90)
- Khoản nợ: phí tất toán sớm (tự nhập %), nút "Dùng phương án này" lưu kế hoạch trả thêm; migration 14.

### Added (D-89)
- Tài sản ròng: biểu đồ đường + "Tất cả"; Mục tiêu 4 trạng thái; Chi tiết thu/chi; Bảo mật; Lịch trả nợ; Phương án tất toán; Lịch sử định giá; menu ⋮; PageHeader cho các màn con còn lại.

### Changed (D-88)
- Form tài sản, nợ, mục tiêu: dòng chọn có biểu tượng (loại, ngày) mở bảng đáy.

### Changed (D-87)
- Chi theo danh mục: thanh tỷ lệ chồng và thanh từng danh mục theo màu danh mục.

### Added (D-86)
- Màn Cảnh báo số dư âm, trạng thái trống Dự báo, khối "Sắp đến hạn" ở Tổng quan; quy đổi và màn tổng quy đổi đa tiền tệ.
- Định kỳ: form dạng dòng chọn + bảng Lặp lại, xác nhận dạng bảng đáy, chi tiết quy tắc, hộp Tạm dừng, lịch sử, xử lý lần lỗi, gợi ý nhanh. Cấu hình `recurring.suggestions`, `recurring.homeUpcomingMax`, `recurring.defaultMode`.
- Thêm giao dịch có dòng Lặp lại và chip tiền tệ; chi tiết giao dịch có nhãn Từ định kỳ.

### Added (Đăng nhập/Đăng ký và Tổng quan theo canvas, D-74)
- Màn Chào; đăng ký có tên hiển thị, đồng ý Điều khoản, hiện/ẩn mật khẩu (đăng nhập cũng có mắt hiện/ẩn). Migration 10 lưu tên hiển thị và bằng chứng đồng ý Điều khoản; cấu hình `legal.*`, `home.recentCount`.
- Tổng quan có chip chọn kỳ (dùng chung với Báo cáo), thẻ Thu/Chi theo kỳ, ngân sách tháng, giao dịch gần đây.

### Added (Dự báo, Định kỳ, Tỷ giá, D-85)
- Chọn tiền tệ có ô tìm (mã/tên); Tỷ giá có thẻ và nhãn Mới/Cũ N ngày/Nhập tay/Chưa có; Giao dịch định kỳ có tab trạng thái, thẻ tổng tháng, nhãn Tự ghi/Hỏi trước và màn lịch sắp đến hạn; Dự báo có biểu đồ đường thực tế/dự báo, thu/chi dự kiến, chi tiết tuần Bảng/Biểu đồ và bảng giả định.
- Cấu hình mới: `forecastChartHistoryDays`, `currencies[].name`.

### Added (Gia đình, D-84)
- Thành viên ghi giao dịch vào tài khoản chung của người khác (có người ghi, xóa theo quyền); dashboard/ngân sách quy đổi tiền tệ gốc kèm ghi chú thiếu tỷ giá; ngân sách theo danh mục; sửa/xóa mục tiêu chung.

### Added (Gia đình hoàn chỉnh, D-83)
- Tài khoản chung + chọn chia sẻ, hoạt động thành viên, ngân sách và mục tiêu chung, quyền riêng tư, chế độ xem Cá nhân/Gia đình, công tắc quyền xem từng thành viên, mã lời mời, gửi lại lời mời, thông báo bị gỡ; migration 12; cấu hình `inviteCodeLength`.

### Changed (Gia đình theo canvas c20/c22, D-82)
- Giới thiệu + tạo nhóm, danh sách thành viên, mời, nhận lời mời, đổi quyền/gỡ, chuyển quyền Chủ nhóm, giải tán, rời nhóm; hộp xác nhận dùng chung.

### Changed (Tài sản và Khoản nợ theo canvas, D-81)
- Danh sách Tài sản/Khoản nợ riêng, form thêm/sửa, màn chi tiết theo canvas c08/c09; cấu hình `wealthTypeStyle`.

### Changed (Tài sản ròng theo canvas, D-80)
- Thẻ tổng có nhãn "Cách tính" (sheet với số thật), thẻ nhắc khi âm, thẻ ba thành phần; màn Lịch sử riêng với chip 6/12/24 tháng và các mốc dạng thẻ. Cấu hình `netWorthHistoryRanges`.

### Changed (Cài đặt theo canvas, D-79)
- Tab Cài đặt có thẻ hồ sơ (tên, email, gói) và các dòng có biểu tượng gom nhóm; Đăng xuất là dòng riêng ở cuối.

### Changed (Hoạt động theo canvas, D-78)
- Giao dịch nhóm theo ngày (tổng thu−chi từng ngày), dòng có biểu tượng; tìm kiếm gọn; sheet bộ lọc (loại, tài khoản, danh mục, khoảng ngày). Nút Xóa chuyển vào màn sửa; Hoàn tác vẫn ở Hoạt động.

### Changed (Ngân sách theo canvas, D-77)
- Chip tháng + sheet chọn tháng, thẻ Ngân sách tổng (số đã chi, Còn/Vượt, Còn N ngày), danh sách theo danh mục có biểu tượng và nhãn mức; Xóa chuyển vào màn sửa. Cấu hình `budgetMonths`.

### Changed (Danh mục theo canvas, D-75)
- Màn Danh mục có tab Chi/Thu, biểu tượng và màu từng danh mục, màn tạo/sửa riêng với bảng chọn biểu tượng/màu; mục "Danh mục đã lưu trữ". Migration 11, cấu hình `categoryStyle`; `PageHeader`, `UnderlineTabs` dùng chung. Chip chọn danh mục ở form giao dịch, ngân sách, định kỳ và onboarding có biểu tượng màu.

### Changed (Tài khoản theo canvas, D-76)
- Danh sách tài khoản có tổng số dư, biểu tượng loại, mục đã lưu trữ; màn chi tiết mới (số dư, Chuyển, Điều chỉnh, giao dịch gần đây, menu Sửa/Lưu trữ); màn tạo có thẻ chọn loại. Form sửa chuyển sang `accounts/edit`.

### Fixed (D-73)
- Ô nhập tiền nhận hậu tố từ cấu hình ("5tr", "45k"); số không đọc được báo đúng lỗi; bấm lại loại giao dịch đang chọn không xóa tài khoản/danh mục đã chọn.

### Fixed (Dự báo, D-72)
- Dự báo không còn tính hai lần khoản định kỳ (chi tiêu trung bình chỉ gồm khoản chi linh hoạt) và tính cả lần định kỳ đang chờ xác nhận.

### Fixed (Giới hạn gói, D-71)
- Hạn mức quy tắc định kỳ chỉ đếm quy tắc đang hoạt động và áp cả khi tiếp tục quy tắc đã tạm dừng; hủy chia sẻ khi xuất báo cáo không trừ lượt.

### Fixed (Sao lưu và Khôi phục, D-70)
- Khôi phục kiểm tra nội dung tệp (giá trị hợp lệ, ngày thật, số tiền, tham chiếu chéo, tiền tệ, tên) và từ chối tệp quá lớn; tệp hỏng không còn ghi dữ liệu sai.

### Fixed / Changed (Đa tiền tệ, Tỷ giá, D-69)
- Chuyển khoản giữa tài khoản khác tiền tệ (nhập số tiền nhận, gợi ý theo tỷ giá, sửa được); nhập lại tỷ giá cùng ngày có hiệu lực; hỏi lại khi tỷ giá lệch bất thường; nhắc tỷ giá nhập tay đã cũ.

### Fixed / Changed (Danh mục, D-68)
- Sửa/khôi phục giao dịch cũ không còn bị chặn khi danh mục hoặc tài khoản của nó đã lưu trữ; thông báo "danh mục đã lưu trữ" đúng nghĩa.
- Danh mục mặc định ẩn/hiện được; xác nhận khi lưu trữ danh mục đang dùng ở định kỳ/ngân sách; khôi phục sao lưu không còn nhân đôi danh mục mặc định; giới hạn độ dài tên.

### Fixed / Changed (Quản lý tài khoản, D-67)
- Lưu trữ tài khoản có hộp xác nhận nêu số dư còn lại, định kỳ đang dùng, chia sẻ gia đình; lưu trữ tự dừng chia sẻ gia đình.
- Sửa số dư ban đầu khi chưa có giao dịch; tài khoản cho phép âm (thẻ tín dụng) nhập/điều chỉnh số dư âm; chặn tên tài khoản trùng; màn Thêm giao dịch hướng dẫn khi chưa có tài khoản.

### Fixed / Changed (Báo cáo, Quyền riêng tư, D-66)
- Báo cáo: khối "Cầu nối số dư" (đầu kỳ + ròng + khác = cuối kỳ); dòng "Hoàn tiền vượt chi" để bảng danh mục luôn cộng ra Tổng chi; xóa khoản chi xóa luôn khoản hoàn liên kết (khôi phục đi cùng).
- Ẩn số dư áp dụng ở mọi màn có số dư (Tài khoản, Tài sản & nợ, Dự báo, Báo cáo, tài khoản gia đình); xóa tài khoản dọn dấu vết xác thực, nhắc xuất dữ liệu trước.

### Fixed / Changed (Đăng nhập, Khóa app, Gia đình, D-65)
- Khóa app: khóa lại khi quay về từ nền sau `security.autoLockSeconds` (mặc định 60 giây); mở khóa dự phòng bằng mật khẩu; đăng xuất xóa thiết lập khóa.
- Mật khẩu: đổi mật khẩu/xóa tài khoản/mở khóa dùng chung khóa tạm khi nhập sai; báo lỗi đúng; mã đặt lại cũ không dùng lại được; gửi lại mã quá sớm không lộ email có tài khoản.
- Gia đình: hộp xác nhận khi chia sẻ tài khoản; ẩn đổi vai trò khi không đủ quyền; tài khoản đã xóa không còn trong chia sẻ; xóa tài khoản chủ nhóm đóng lời mời đang chờ.

### Fixed / Changed (Định kỳ, Nợ, Mục tiêu, D-64)
- Định kỳ: quy tắc có ngày kết thúc tự chuyển "Đã kết thúc" (không còn chiếm giới hạn gói); bị lỡ quá lâu chỉ tự ghi 31 lần gần nhất, các lần cũ chờ xác nhận; nút "Bỏ qua tất cả"; xử lý định kỳ nhẹ hơn mỗi lần nạp dữ liệu; nhập "5tr/200k" ở biểu mẫu và ô xác nhận.
- Nợ: tiền lãi trả nợ gắn với khoản trả — xóa/khôi phục khoản trả thì lãi đi cùng; không sửa số tiền/tài khoản của khoản trả; khôi phục vượt dư nợ có thông báo rõ.
- Mục tiêu: sửa được tên, số tiền, hạn (trạng thái tự cập nhật); thông báo lỗi đúng nghĩa cho hạn ở quá khứ, mục tiêu tạm dừng/đã lưu trữ.

### Fixed / Changed (Ngân sách, D-63)
- Múi giờ cấu hình `timezone` (mặc định Asia/Ho_Chi_Minh): "hôm nay" và ranh giới tháng của ngân sách/báo cáo không còn phụ thuộc múi giờ của máy.
- Sửa được ngân sách có danh mục đã lưu trữ (danh mục hiện kèm nhãn "đã lưu trữ" để bỏ chọn); mức mới "Đã dùng hết hạn mức" (đúng bằng hạn mức), "vượt" chỉ khi chi quá.
- Chi bằng ngoại tệ thiếu/cũ tỷ giá: ngân sách báo số liệu chỉ là ước tính thay vì bỏ qua im lặng.
- Cảnh báo ngay khi một khoản chi làm ngân sách chạm thêm ngưỡng; thẻ "Ngân sách cần chú ý" ở Trang chủ; "Sao chép ngân sách từ tháng trước".
- Form ngân sách/mục tiêu/đóng góp nhận "5tr", "200k" và báo sai định dạng riêng.

### Fixed / Changed (luồng giao dịch, D-62)
- Danh mục mới và giao dịch ghi trong một transaction (lưu lỗi không để lại danh mục; dùng lại danh mục cùng tên, khôi phục nếu đang lưu trữ).
- Phí chuyển tiền: chọn được danh mục (mặc định "Phí ngân hàng" theo cấu hình), mô tả theo i18n, gắn với giao dịch chuyển (migration v9): xóa/khôi phục/đổi ngày đi cùng.
- Sửa khoản thu/chuyển làm tài khoản không cho âm xuống dưới 0 thì hỏi lại; sửa được tài khoản (cùng loại tiền); màn sửa hiện tài khoản của giao dịch chuyển; nhân bản giao dịch; xung đột phiên bản tải lại và nạp lại biểu mẫu.
- Số tiền: báo "không hợp lệ" riêng, nhận "50k/1,5tr/2tỷ" theo cấu hình, dấu chấm chỉ là phân tách nghìn đúng nhóm ("1.5" bị từ chối thay vì thành 15).
- Nhập nhanh: gợi ý tài khoản/danh mục gần nhất, nút Hôm nay/Hôm qua, bỏ hộp thoại chặn, ở lại để ghi tiếp (cấu hình); hoàn tác xóa nhiều bước.

### Fixed (Onboarding, D-61)
- Lỗi hiện đúng ô và được xóa khi đổi bước; quay lại Ngân sách/Giao dịch đầu thì sửa được; không tạo trùng giao dịch đầu sau khi tắt/mở app; danh mục đã lưu trữ chọn lại được; bàn phím không che ô nhập (iOS).

### Added (tài liệu)
- `docs/developer-guide.md`, `docs/deployment-guide.md`.
- Thêm: CONTRIBUTING, SECURITY, PR template (`.github/`), NOTICE, incident-response, support-playbook, store-listing, environments, testing-strategy, accessibility, design-system, glossary, user-guide, backend-spec, migration-to-backend.
- README và thư mục `docs/` (kiến trúc, quy ước, ADR, từ điển dữ liệu, cấu hình, bảo mật, chính sách dữ liệu, runbook phát hành, hợp đồng OTP, checklist máy thật, truy vết, roadmap, FAQ, bản nháp pháp lý).

### Added (đợt M)
- Khôi phục dữ liệu từ bản sao lưu JSON (gộp theo mã, xem trước, nguyên tử); màn `restore`.
- Kênh gửi mã đặt lại mật khẩu cấu hình được (`passwordReset.delivery`: local/http/off), chọn theo biến môi trường build.

### Changed (đợt M)
- Bỏ cờ `localResetCode`; production thiếu cấu hình thì không lộ mã.

### Added (đợt I–L, xử lý rà soát design)
- Onboarding theo design (Bỏ qua, ngân sách tự do, Chi/Thu + tài khoản); danh mục mặc định theo design.
- Khóa tạm đăng nhập, lịch sử mật khẩu (migration v8), quên mật khẩu có đếm ngược và quy tắc.
- Báo cáo: bộ lọc kỳ, chuyển biểu đồ/bảng, xu hướng 6 tháng, xem giao dịch theo danh mục, xuất CSV/PDF (có hạn mức theo gói).
- Nút nổi thêm giao dịch.

### Changed (đợt I–L)
- Thanh tab: Tổng quan, Giao dịch, Ngân sách, Báo cáo, Cài đặt.
- Font Inter chọn theo biến thể đúng độ đậm; chờ font tối đa `ui.fontWaitMs`.

### Added (đợt H, theo Product Audit)
- Quên mật khẩu cục bộ (migration v7, cấu hình `passwordReset`, cờ `localResetCode`).
- Onboarding ONB-01..06 với tiến độ lưu theo người dùng.
- Font Inter; Báo cáo theo Tháng/Quý/Năm và theo tài khoản.

### Changed
- Duyệt toàn bộ 515 chuỗi giao diện (cờ `pending` = false).
- Cảnh báo khi xóa giao dịch làm số dư tài khoản (không cho âm) xuống dưới 0 (D-09).
- Danh mục mặc định nạp một lần theo cấu hình `defaultCategories` (D-10).
- Xóa/khôi phục giao dịch trả nợ đồng bộ dư nợ khoản vay (lịch sử `reversal`).
- Thao tác ghi trên giao diện bắt lỗi nghiệp vụ và hiển thị thông báo (`ErrorNote`).


### Added (đợt D–E)
- Hủy lần định giá lại tài sản, hoàn tác lần cập nhật dư nợ gần nhất (migration v6, lịch sử giữ nguyên).
- Biểu đồ cột cho lịch sử Tài sản ròng và Dự báo; Hoạt động có phân trang "Tải thêm" (cấu hình `activityPageSize`).

### Added (đợt A–C)
- Quyền riêng tư: ẩn số dư lưu bền, che nội dung khi rời ứng dụng (cờ `privacyMask`), xuất dữ liệu JSON, xóa (vô hiệu hóa) tài khoản có xác nhận mật khẩu.
- Gia đình: xem số dư và hoạt động gần đây của tài khoản được chia sẻ (chỉ đọc).
- Mục tiêu: hủy đóng góp (migration v5), lịch sử giữ nguyên.

### Added (giai đoạn 5–7)
- Danh mục: tạo/đổi tên/lưu trữ/khôi phục, chống trùng tên; sửa tài khoản và điều chỉnh số dư có lý do; tìm kiếm và lọc giao dịch (từ khóa không dấu, loại, tài khoản); hoàn tiền liên kết giao dịch chi gốc.
- Dự báo dòng tiền: tầm nhìn/nguồn chọn được, giả định nêu rõ, cảnh báo số dư âm, chi tiết theo tuần.
- Gói của tôi (Premium thử nghiệm): so sánh gói, mức dùng quy tắc định kỳ.
- Gia đình: `FamilyService` + migration v4 (nhóm, vai trò, lời mời có hạn, chia sẻ tài khoản, chuyển quyền, giải tán), nút disabled kèm lý do theo vai trò.
- Cài đặt: giao diện theo hệ thống/sáng/tối; Đổi mật khẩu; lịch sử Tài sản ròng theo tháng.
- Cấu hình: `forecastHorizonDays`, `forecastHistoryWindowDays`, `netWorthHistoryMonths`.

### Fixed
- "Hôm nay" không còn lệch theo UTC trên thiết bị (người ở UTC+7 từ 0h–7h không bị báo ngày tương lai).

### Changed
- Báo cáo: chọn tháng và so sánh với tháng trước.
- Ô ngày ở Thêm giao dịch nhập theo DD/MM/YYYY (có kiểm tra ngày thật).

### Added
- Tài sản và Khoản nợ: `WealthService` (tạo, định giá lại có lịch sử, cập nhật dư nợ có lý do, lưu trữ), migration v3, màn Tài sản ròng/chi tiết tài sản/chi tiết nợ (trả nợ gốc + lãi, lịch trả ước tính). `repayDebt` kiểm tra tiền tệ và ghi lịch sử dư nợ.
- Giao dịch định kỳ: `createRule`/`updateRule`/`setRuleStatus` (kiểm tra danh mục, tài khoản, giới hạn gói), màn danh sách + xác nhận/bỏ qua lần chờ + tạo/sửa quy tắc; Trang chủ nhắc số khoản chờ xác nhận và hiện Tài sản ròng.
- Cấu hình: `assetTypes`, `liabilityTypes`, `defaultScheduleMonths`, `currentPlan()`.
- Ngân sách (theo tháng, tổng hoặc theo danh mục, cảnh báo ngưỡng, xóa mềm) và Mục tiêu (tiến độ, mốc, ước tính, đóng góp, tạm dừng/lưu trữ): dịch vụ `PlanService` và các màn hình; cấu hình `goalMilestonesPct`.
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
