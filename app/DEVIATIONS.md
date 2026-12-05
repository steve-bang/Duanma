# DEVIATIONS và giả định cần chủ sản phẩm duyệt

Ghi lại mọi chỗ lệch tài liệu BA/thiết kế hoặc phải chọn khi tài liệu chưa nói rõ.

| # | Nội dung | Lý do | Ảnh hưởng | Trạng thái |
|---|---|---|---|---|
| D-01 | Công nghệ: monorepo `app/*`, chạy local (lưu cục bộ) giai đoạn đầu, nối hạ tầng khi chuẩn bị phát hành. Lớp domain độc lập hạ tầng. | Yêu cầu của chủ sản phẩm 04/12/2026. Tài liệu BA chốt PostgreSQL (§10) nên hạ tầng sau này dự kiến là backend + PostgreSQL. | Lớp dữ liệu qua interface để thay bằng API sau. | Đã chốt |
| D-02 | Hoàn tiền giảm chi phí ở kỳ của **ngày hoàn**, không phải kỳ của giao dịch gốc. | BA (TXN-BR-025, REP-BR-011) chưa nói kỳ nào. | Hoàn khác tháng với giao dịch gốc: tháng gốc giữ nguyên chi phí, tháng hoàn giảm. | Đã duyệt 04/12/2026 |
| D-03 | Hoàn tiền không phải thu nhập (không vào Income). | BA: "không mặc định xem là thu nhập thông thường". | Báo cáo thu nhập không gồm hoàn tiền. | Theo BA |
| D-04 | Lịch trả nợ ước tính mặc định phương pháp **niên kim** (trả đều), có tùy chọn gốc đều. | BA (LIA-BR-015) chỉ nói tách gốc và lãi theo lãi suất đã nhập. | Số liệu lịch trả khác nhau theo phương pháp. | Đã duyệt 04/12/2026 |
| D-05 | Dự báo: bật cả "ngân sách còn lại" và "chi tiêu trung bình" thì lấy mức **lớn hơn** mỗi ngày. Ngân sách còn lại chia đều các ngày còn lại trong tháng. | BA (FCS-BR-002) chưa nói cách kết hợp. | Tránh cộng trùng; dự báo thận trọng. | Đã duyệt 04/12/2026 |
| D-06 | Tiếp tục quy tắc định kỳ sau tạm dừng không bù các lần bị lỡ trong lúc dừng. | BA (REC-BR-006) chưa nói. | Người dùng không bị sinh hàng loạt giao dịch cũ. | Đã duyệt 04/12/2026 |
| D-07 | Tiền lưu dạng số nguyên theo đơn vị nhỏ nhất (VND: đồng; USD: cent), quy đổi tỷ giá bằng bigint. | GBR-004 cấm số thực. | Cột tiền dùng kiểu số nguyên 64 bit khi lên PostgreSQL. | Theo BA |
| D-08 | Chuỗi hiển thị do AI viết gắn `pending: true` trong `app/i18n`. | Quy trình duyệt chữ. | Cần duyệt trước phát hành. | Chờ duyệt |
| D-09 | Sửa/xóa một giao dịch làm số dư tài khoản (không cho âm) rơi xuống dưới 0 **không bị chặn** ở bước xóa; chỉ kiểm tra khi ghi mới hoặc sửa chính giao dịch đó. | BA (TXN-EC-007) chỉ nói chặn khi chuyển/chi vượt số dư. | Có thể xuất hiện số dư âm sau khi xóa khoản thu cũ. Cần quyết định: chặn xóa hay chỉ cảnh báo. | Đã quyết 04/12/2026: cảnh báo khi xóa làm số dư âm, người dùng đồng ý thì xóa (`negativeAfterDelete` + hộp xác nhận ở Hoạt động). |
| D-10 | Chưa nạp danh mục mặc định (ngoại trừ ý "Chưa phân loại" mà BA nói là có thể có). | Không bịa danh mục; BA chưa liệt kê danh sách chính thức. | Cần danh sách danh mục mặc định từ chủ sản phẩm. | Đã quyết 04/12/2026: em đề xuất 10 danh mục chi + 6 danh mục thu (cấu hình `defaultCategories`, tên i18n chờ duyệt), nạp một lần cho người dùng chưa có danh mục. Anh có thể chỉnh danh sách. |
| D-11 | Mật khẩu: tối thiểu 8 ký tự, gồm chữ và số (lấy từ chữ trên màn Đăng ký), đặt trong cấu hình. Băm PBKDF2-SHA256, 210.000 vòng (cấu hình). | BA chỉ nói "hash bằng thuật toán phù hợp". | Trên React Native cần bản băm riêng cùng giao diện `PasswordHasher`. | Đã duyệt 04/12/2026 |
| D-12 | Chưa có khóa tài khoản sau nhiều lần đăng nhập sai và chưa có đặt lại mật khẩu qua email (cần backend gửi mail). | Giai đoạn local không có máy chủ. | Làm khi nối hạ tầng. | Hoãn |
| D-13 | Cột `deleted_at` trên bảng nghiệp vụ; nhật ký thay đổi giao dịch ghi vào `audit_log` (trước/sau dạng JSON). | TXN-BR-017, TXN-EC-020. | Nhật ký chưa phủ các thực thể khác (tài khoản, ngân sách…). | Chờ duyệt |

## Giai đoạn 3 (màn hình)
- D-14: Mới làm lát cắt đầu (xác thực, Trang chủ, Hoạt động, Thêm giao dịch, Báo cáo theo danh mục, Hồ sơ, Tài khoản). Chưa làm: Ngân sách, Mục tiêu, Tài sản/Nợ, Giao dịch định kỳ, Dự báo, Gia đình, Premium (cờ mô phỏng) — dịch vụ/logic đã có ở giai đoạn 1–2, còn thiếu màn.
- D-15: (đã xử lý) Báo cáo chọn được tháng (không xem tháng tương lai) và so sánh với tháng liền trước; chưa có so sánh theo khoảng tùy chọn hay theo quý/năm.
- D-16: Thêm giao dịch: ngày nhập gõ tay DD/MM/YYYY (đã đổi theo yêu cầu; chưa có bộ chọn ngày dạng lịch); chưa tạo ngoại tệ/tỷ giá trên UI.
- D-17: Do chưa có danh mục mặc định (D-10), người dùng tự nhập tên danh mục lần đầu ngay trong màn Thêm giao dịch.
- D-18: Số vòng băm mật khẩu trên thiết bị đặt 100.000 (qua cấu hình runtime) để mở app không chậm; cần đo trên máy thật rồi chốt.
- D-19: Chưa có lớp offline/đồng bộ: dữ liệu chỉ ở máy; trạng thái `offline` có sẵn trong UI nhưng chưa được kích hoạt tới khi nối hạ tầng.
- D-20: Sửa giao dịch trên UI chỉ cho số tiền, ngày, ghi chú, danh mục (chi/thu); không đổi tài khoản hoặc loại; hoàn tiền, điều chỉnh, trả nợ chỉ xóa/khôi phục. Cần anh xác nhận có muốn đổi tài khoản khi sửa không. **[Đã duyệt 04/12/2026]**
- D-21: Sửa lỗi múi giờ: "hôm nay" của dịch vụ trước đây lấy theo UTC; nay thiết bị truyền ngày địa phương qua `Clock.today` (GEC-009). Không truyền thì vẫn dùng UTC (mặc định cũ).
- D-22: Tỷ giá chỉ nhập tay về tiền tệ gốc; tỷ giá tự động cần hạ tầng nên để lúc publish.

## Ngân sách và Mục tiêu
- D-23: Ngân sách chỉ tính theo tiền tệ gốc; chưa có sao chép/chuyển dư sang tháng sau; cho đặt ngân sách tháng tương lai; lối vào qua Hồ sơ (chưa có thẻ tóm tắt trên Trang chủ).
- D-24: Mục tiêu: đóng góp chưa sửa/xóa được trên UI (chỉ cộng dồn); mốc phần trăm lấy từ cấu hình `goalMilestonesPct` (mặc định 25/50/75/100, cần anh xác nhận); mục tiêu tạm dừng không nhận đóng góp, mục tiêu đã lưu trữ chỉ khôi phục; chưa liên kết mục tiêu với tài khoản cụ thể. **[Đã duyệt 04/12/2026]**
- D-25: Ngưỡng cảnh báo ngân sách dùng cấu hình `budgetWarnThresholds` (mặc định 80% và 100%): màn hình hiển thị "gần chạm" từ ngưỡng thấp nhất, "đã vượt" từ ngưỡng cao nhất; chưa gửi thông báo đẩy (cần hạ tầng).

## Tài sản, Nợ, Giao dịch định kỳ
- D-26: Loại tài sản (5) và loại khoản nợ (5) theo canvas, đọc từ cấu hình `assetTypes`/`liabilityTypes`; nhãn ở chuỗi i18n `asset.type.*`/`liability.type.*` (chờ duyệt). Thêm loại mới chỉ cần sửa cấu hình và chuỗi.
- D-27: Migration v3 thêm bảng lịch sử định giá (`asset_valuations`), lịch sử dư nợ (`liability_changes`) và cột `liabilities.archived`. Lưu trữ khoản nợ chỉ là cờ ẩn (dư nợ vẫn tính vào Tài sản ròng, NW-BR-012); lưu trữ tài sản = ngừng sở hữu (không tính, NW-BR-011).
- D-28: Giá trị tài sản hiện tại = lần định giá có ngày hiệu lực mới nhất; nhập bù ngày cũ chỉ vào lịch sử. Cập nhật dư nợ bắt buộc có lý do và không tạo giao dịch thu chi.
- D-29: Trả nợ yêu cầu tài khoản trả cùng tiền tệ với khoản nợ (trả chéo tiền tệ chưa hỗ trợ); đã bổ sung kiểm tra trong `repayDebt`.
- D-30: Gói đang áp dụng suy từ cờ `premiumMock` (bật = Premium, 50 quy tắc; tắt = Free, 5 quy tắc); chưa nối thanh toán thật. Số quy tắc đã kết thúc không tính vào giới hạn.
- D-31: Quy tắc định kỳ có ngày bắt đầu ở quá khứ sẽ sinh các lần đã qua ở trạng thái chờ xác nhận (UI có cảnh báo). Sửa quy tắc cho đổi cả loại/tài khoản nhưng chỉ áp dụng lần sau. Lịch trả nợ chỉ có phương pháp niên kim (D-04), số kỳ mặc định từ `defaultScheduleMonths` (12). **[Đã duyệt 04/12/2026]**
- D-32: Chưa làm: biểu đồ lịch sử giá/dư nợ (hiện là danh sách), sửa/xóa bản ghi lịch sử, thông báo nhắc đến hạn (cần hạ tầng), Dự báo, Gia đình, Premium thật.


## Hoàn thiện MVP, Dự báo, Premium, Gia đình, Cài đặt (giai đoạn 5–7)
- D-33: Dự báo: tổng chỉ gộp tài khoản tiền tệ gốc (ngoại tệ được đếm và ghi chú "chưa gồm"); ngân sách còn lại và chi tiêu trung bình áp cho TỔNG để không nhân lên theo từng tài khoản; cảnh báo số dư âm theo từng tài khoản chỉ dựa trên các khoản định kỳ đã biết (chưa tính chi tiêu ước tính). Tầm nhìn (30/60/90 ngày) và cửa sổ lịch sử (90 ngày) lấy từ cấu hình `forecastHorizonDays`, `forecastHistoryWindowDays`. Màn Dự báo dùng danh sách theo tuần, chưa có biểu đồ đường.
- D-34: Gia đình (migration v4: nhóm, thành viên, lời mời, tài khoản chia sẻ) chạy cục bộ: "thành viên khác" là tài khoản khác trên cùng thiết bị, nhận lời mời bằng cách đăng nhập đúng email. Chia sẻ thật giữa thiết bị cần backend (chưa làm). Màn Gia đình chỉ hiện TÊN tài khoản chia sẻ của người khác; chưa gộp số dư/giao dịch chung vào Trang chủ, Báo cáo, Ngân sách, Mục tiêu chung (canvas 20.3–20.5 chưa làm). Thu hồi lời mời lưu trạng thái "đã từ chối". Giới hạn thành viên tính cả lời mời còn hiệu lực và theo gói của người dùng hiện tại (mock Premium).
- D-35: Lịch sử Tài sản ròng dựng lại theo cuối tháng: tài sản đã ngừng sở hữu bị loại khỏi mọi mốc (chưa lưu ngày bán); tài khoản tính từ ngày tạo; tài sản/nợ tính từ bản ghi định giá/dư nợ đầu tiên. Số tháng từ cấu hình `netWorthHistoryMonths` (6).
- D-36: Danh mục: tên không trùng (không phân biệt hoa/thường) trong cùng loại, chỉ xét danh mục chưa lưu trữ; khôi phục danh mục bị chặn nếu trùng tên. Sửa tài khoản: không tắt "cho phép số dư âm" khi số dư đang âm. Hoàn tiền trên UI: chọn giao dịch chi gốc (còn hoàn được > 0, tối đa 10 gần nhất) hoặc không liên kết (bắt buộc danh mục).
- D-37: Premium chỉ hiển thị so sánh gói, mức dùng và thông báo thử nghiệm; không có nút mua/khôi phục/hủy (cần cửa hàng ứng dụng). Cài đặt: giao diện theo hệ thống/sáng/tối lưu ở SecureStore; Đổi mật khẩu dùng `AuthService.changePassword`. Chưa làm: quản lý thiết bị, xuất dữ liệu, xóa tài khoản, thông báo, onboarding nhiều bước (Trang chủ trống đã dẫn tới tạo tài khoản đầu tiên), Smart Finance.

## Đợt A–B (quyền riêng tư, dữ liệu, gia đình chỉ đọc)
- D-38: Ẩn số dư: tùy chọn lưu bền (SecureStore), bật ở Cài đặt hoặc nút mắt ở Trang chủ (bấm là lưu). Che nội dung khi ứng dụng rời tiền cảnh bằng cờ cấu hình `privacyMask` (mặc định bật); trên iOS lớp che cũng hiện thoáng qua khi hộp thoại Face ID mở (cần thử trên máy thật).
- D-39: Xuất dữ liệu: JSON qua bảng chia sẻ hệ thống (không kèm mật khẩu/băm; có cả bản ghi đã xóa mềm). Dữ liệu rất lớn có thể vượt giới hạn chia sẻ của hệ điều hành; xuất ra file thật cần thư viện file (chưa thêm).
- D-40: Xóa tài khoản = vô hiệu hóa: ẩn danh hóa email (`deleted+<id>@deleted.invalid`), xóa băm mật khẩu, rời nhóm/dừng chia sẻ; dữ liệu tài chính không xóa cứng. Chủ nhóm còn thành viên khác phải chuyển quyền trước; chủ nhóm một mình thì nhóm tự giải tán. Chính sách xóa vĩnh viễn theo thời hạn cần quyết khi có backend.
- D-41: Gia đình chỉ đọc: thành viên thấy số dư và 5 giao dịch gần nhất của tài khoản được chia sẻ (không lộ tên tài khoản đối ứng); số dư chung KHÔNG cộng vào Trang chủ/Tài sản ròng của người xem (giữ riêng tư tài chính cá nhân). Chưa cho thành viên ghi giao dịch vào tài khoản chung, chưa có ngân sách/mục tiêu chung (canvas 20.3–20.4).

## Đợt C (đóng góp mục tiêu)
- D-42: Hủy đóng góp = đánh dấu `voided_at` (migration v5, không xóa cứng); Current giảm tương ứng nhưng không âm; Completed tụt dưới Target quay lại Active; mục tiêu lưu trữ không sửa được. "Sửa số tiền" = hủy rồi ghi lại (không có thao tác sửa riêng). Bản xuất dữ liệu vẫn kèm đóng góp đã hủy (có `voidedAt`). Màn Mục tiêu chỉ liệt kê 3 đóng góp gần nhất; chưa có trang lịch sử đầy đủ. Sửa/xóa lịch sử định giá tài sản và dư nợ vẫn chưa làm.

## Đợt D–E (hủy lịch sử, biểu đồ, phân trang)
- D-43: Hủy lần định giá lại (chỉ loại `update`, không hủy bản ban đầu; giá trị hiện tại tính lại từ bản còn hiệu lực mới nhất) và hoàn tác lần cập nhật dư nợ GẦN NHẤT (chỉ loại cập nhật tay, cần có bản ghi trước đó). Bản trả nợ không hoàn tác được vì gắn với giao dịch; muốn sửa sai thì xóa mềm giao dịch trả nợ theo luật giao dịch (khi đó dư nợ không tự quay lại: đã ghi nhận, cần anh quyết hướng xử lý). Migration v6; lịch sử bị hủy vẫn có trong bản xuất.
- D-44: Biểu đồ cột tự dựng bằng View (không thêm thư viện đồ họa) cho lịch sử Tài sản ròng và dự báo theo tuần; hỗ trợ giá trị âm; có nhãn truy cập tóm tắt từng cột. Chưa có biểu đồ đường/tương tác (chạm xem giá trị). Nhãn cột dự báo dạng DD/MM theo định dạng ngày hiện tại.
- D-45: Hoạt động hiển thị theo trang `activityPageSize` (mặc định 50) kèm nút "Tải thêm"; dữ liệu vẫn nạp toàn bộ vào bộ nhớ rồi cắt khi hiển thị (đủ cho quy mô cá nhân; truy vấn phân trang ở tầng dữ liệu để dành khi cần).

## Đợt F–G (đồng bộ trả nợ, độ bền thao tác)
- D-46: Xóa mềm giao dịch trả nợ cộng lại phần gốc vào dư nợ (mở lại nếu đã tất toán) và ghi lịch sử loại `reversal` (không hoàn tác riêng được); khôi phục giao dịch trừ lại, bị chặn nếu vượt dư nợ hiện tại. Khoản chi lãi là giao dịch riêng, xóa riêng. Hộp xác nhận xóa có ghi chú cho giao dịch trả nợ.
- D-47: Thêm `useActionError`/`ErrorNote`: mọi thao tác ghi từ giao diện (tỷ giá, mục tiêu, ngân sách, tài khoản, định kỳ, tài sản, khoản nợ, xóa/khôi phục giao dịch) bắt lỗi nghiệp vụ và hiện thông báo thay vì làm sập màn hình. Chuỗi mới đều `pending` (chờ duyệt).


## Đợt H (theo Product Audit AUD-02/03/05/08)
- D-48: Quên mật khẩu chạy cục bộ (AUTH-05/04/06): email → mã 6 số → mật khẩu mới. Mã hết hạn sau 10 phút, tối đa 5 lần nhập sai, chờ 60 giây mới gửi lại (cấu hình `passwordReset`). Mã lưu dạng băm, dùng một lần; email lạ nhận phản hồi giống nhau (không lộ tài khoản). **Kênh gửi mã:** xem D-59 (cờ `localResetCode` đã bỏ, thay bằng cấu hình `passwordReset.delivery`). Chưa làm khóa tạm khi đăng nhập sai nhiều lần (AUTH-10).
- D-49: Onboarding ONB-01..06 (giới thiệu 3 trang → tài khoản đầu → danh mục gợi ý → ngân sách đầu tùy chọn → giao dịch đầu tùy chọn → hoàn tất). Tiến độ lưu sau mỗi bước; người dùng cũ đã có tài khoản coi như đã xong. Danh mục bỏ chọn được lưu trữ, không xóa cứng. Mức ngân sách gợi ý (5/10/15 triệu) nằm trong cấu hình `onboarding.budgetSuggestionsMinor`. Chỉ cho tài khoản đầu dùng tiền tệ gốc; loại tài khoản gồm tiền mặt, ngân hàng, ví điện tử theo canvas.
- D-50: Nạp font Inter (400/500/600/700) bằng expo-font, ánh xạ độ đậm từ token. Giao diện hiển thị font hệ thống trước rồi đổi sang Inter khi nạp xong (có thể thấy chữ đổi font ở lần mở đầu); lỗi nạp thì giữ font hệ thống.
- D-51: Báo cáo có chọn kỳ Tháng/Quý/Năm, so sánh với kỳ trước cùng loại, và mục "Theo tài khoản" (thu, chi ròng, ròng của từng tài khoản theo tiền tệ riêng; chuyển tiền không tính). Chưa có khoảng ngày tùy chọn.
- D-52: Đã duyệt toàn bộ 515 chuỗi giao diện ngày 04/12/2026 (AUD-09): cờ `pending` chuyển sang false. Chuỗi mới do AI viết vẫn phải đặt `pending: true` cho tới khi được duyệt.

## Đợt I–L (xử lý rà soát design, 04/12/2026)
- D-53: Danh mục mặc định chốt theo design (ONB-03/CAT-01): chi 11, thu 3, chọn sẵn 7, bắt buộc "Khác" (chi, thu); nằm trong cấu hình `defaultCategories`. Danh mục bỏ chọn được lưu trữ, không xóa cứng.
- D-54: Onboarding có "Bỏ qua" ở mọi bước tùy chọn, ngân sách nhập tự do kèm "mỗi ngày chi khoảng…" (làm tròn theo `onboarding.dailyRoundMinor`), giao dịch đầu có chuyển Chi/Thu và chọn tài khoản.
- D-55: Đăng nhập sai khóa tạm theo cấu hình `login` (mặc định 5 lần/15 phút; **giả định của em, anh duyệt lại số**). Quên mật khẩu có đếm ngược mã, quy tắc mật khẩu, đếm lần thử; không dùng lại 3 mật khẩu gần nhất (`passwordHistoryCount`). Migration v8. Đặt lại mật khẩu xóa khóa.
- D-56: Báo cáo theo design: REP-05 (kỳ và bộ lọc, gồm khoảng ngày tùy chọn), chuyển biểu đồ/bảng, biểu đồ 6 tháng, xem giao dịch theo danh mục, xuất CSV/PDF. Bộ lọc dùng chung giữa các màn Báo cáo, Trang chủ không dùng. Mục "Theo tài khoản" giữ lại dưới dạng bộ lọc tài khoản. Xuất: gói Free tối đa 3 lần/tháng, Premium không giới hạn (`plans.*.maxExportsPerMonth`, **giả định**); lượt đếm lưu trên máy. PDF/CSV cần thử trên máy thật.
- D-57: Thanh tab theo design: Tổng quan, Giao dịch, Ngân sách, Báo cáo, Cài đặt. Thêm giao dịch mở bằng nút nổi (+) ở Tổng quan và Giao dịch (màn `add` ẩn khỏi tab). Ngân sách chuyển thành tab.
- D-58: Font: độ đậm chọn đúng biến thể Inter (`withInter`), bỏ fontWeight đi kèm để Android không in sai; Gate chờ font tối đa `ui.fontWaitMs` (2500ms) rồi dùng font hệ thống. Cần thử trên Android thật.
## Đợt M (khôi phục sao lưu, gửi mã thật)
- D-59: Gửi mã đặt lại mật khẩu qua `ResetCodeSender` (cấu hình `passwordReset.delivery`). Chọn theo môi trường build, không sửa mã: có `EXPO_PUBLIC_RESET_DELIVERY_URL` (https) → `http` gửi POST JSON `{email, code, expiresAt, ttlMinutes}` tới dịch vụ email/OTP, mã KHÔNG hiện trên máy; không có URL: bản dev (`__DEV__`) hoặc build thử nội bộ có `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE=1` → `local` hiện mã ngay (demo); còn lại → `off` (không gửi, không lộ mã), nên build production quên cấu hình cũng không lộ mã. Lỗi gửi bị nuốt có chủ đích để không lộ email có tồn tại; người dùng gửi lại sau 60 giây. **Giới hạn:** mã vẫn do thiết bị sinh và kiểm tra, nên chưa chống được kẻ kiểm soát máy; khi có backend sở hữu bước xác minh thì thay `createResetSender` bằng cổng gọi server. Dịch vụ nhận cần tự giới hạn tần suất và xác thực phía nó (app không chứa khóa bí mật).
- D-60: Khôi phục từ bản sao lưu (AUD-01), Cài đặt → "Khôi phục từ bản sao lưu": chọn tệp `.json` (expo-document-picker) hoặc dán nội dung → kiểm tra và xem trước (số mục sẽ thêm/đã có) → xác nhận. Cách gộp: theo mã bản ghi, cái đã có giữ nguyên (không ghi đè, không xóa), cái thiếu được thêm lại kể cả bản đã xóa mềm/đã hủy; chạy lại không nhân đôi. Toàn bộ trong một giao dịch DB; tệp hỏng, tham chiếu thiếu, số tiền không nguyên, mã trùng, hoặc mã thuộc người dùng khác → từ chối và không đổi gì. Dữ liệu luôn gán cho người dùng hiện tại. **Giới hạn:** bản xuất không có ngân sách, mục tiêu, quy tắc định kỳ, danh mục đã xóa mềm nên không khôi phục được các mục đó; không có thông tin đăng nhập trong bản sao lưu nên không khôi phục tài khoản đăng nhập; tỷ giá khôi phục nhận mã mới. Dán tệp rất lớn có thể chậm (đọc hết vào bộ nhớ). Cần thử chọn tệp trên máy thật.

### Checklist phát hành (việc của anh, ngoài mã nguồn)
1. Dựng dịch vụ email/OTP nhận `POST` như D-59 (trả 2xx khi đã nhận), có giới hạn tần suất theo email/IP.
2. Đặt `EXPO_PUBLIC_RESET_DELIVERY_URL=https://…` trong môi trường build production (EAS secrets/env). Không đặt `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE`.
3. Thử trên bản build production: nhận được email, màn quên mật khẩu không hiện mã.


## D-61 — Sửa lỗi luồng Onboarding (rà soát mục 2–7)
- Lỗi hiện đúng ô nhập; đổi bước xóa lỗi cũ (`useActionError.clear`).
- Quay lại bước Ngân sách/Giao dịch đầu: điền sẵn từ CSDL và **sửa** thay vì bỏ qua; đổi loại thu/chi = xóa mềm bản cũ + tạo bản mới. Giao dịch đầu dùng khóa chống trùng `onboarding:first-txn:<userId>:<rev>` (rev lưu bền ở SecureStore `pfm.onboarding.<userId>.refs`) nên tắt/mở app không tạo bản thứ hai.
- Bước Danh mục: chip gồm cả danh mục đã lưu trữ; chọn lại thì khôi phục; chỉ ghi phần thay đổi. Màn tổng kết đếm danh mục chưa lưu trữ.
- `Screen` bọc `KeyboardAvoidingView` (iOS padding; Android tự co cửa sổ) — **cần xác nhận trên máy thật**.
- **Chưa làm** (không nằm trong yêu cầu): mục 1 (liên kết khôi phục trên onboarding cho thiết bị mới), 8 (nút Back Android), 9 ("Bỏ qua"/"Để sau" trùng lặp), 10 (đếm danh mục chưa tính 2 mục "Khác" bắt buộc), 11 (không sửa được tài khoản tạo trong onboarding).

## D-62 — Sửa lỗi luồng thêm/sửa/xóa giao dịch (rà soát mục 1–9)
- **Danh mục mới** ghi cùng transaction với giao dịch; dùng lại danh mục cùng tên (không phân biệt hoa thường), khôi phục nếu đang lưu trữ.
- **Phí chuyển tiền**: ô chọn danh mục (mặc định theo `txn.transferFeeCategoryCode`, tự tạo nếu chưa có), mô tả lấy từ i18n (bỏ chuỗi viết cứng ở domain), **migration v9** thêm `transactions.fee_of_id` (chỉ thêm cột). Xóa/khôi phục giao dịch chuyển kéo theo phí; đổi ngày kéo theo ngày của phí. Phí tạo **trước** v9 không có liên kết nên không đi cùng (ứng dụng chưa phát hành, chấp nhận).
- **Sửa khoản thu/chuyển**: `negativeAfterEdit` cảnh báo (không chặn) nếu tài khoản không cho âm xuống dưới 0, nhất quán D-09. Khoản chi vẫn bị domain chặn như cũ.
- **Nhập số tiền**: `parseAmountText` thay logic cũ — dấu chấm chỉ hợp lệ khi đúng nhóm 3 chữ số ("1.5" trước đây thành 15, nay báo sai định dạng); hậu tố qua `txn.amountSuffixes`; lỗi định dạng có thông báo riêng `error.amount_format`.
- **Nhập nhanh**: `txn.addAfterSave` mặc định `stay` (đổi hành vi cũ là chuyển sang danh sách); gợi ý tài khoản/danh mục từ giao dịch gần nhất; hộp thoại chặn được thay bằng thông báo trong màn.
- **Sửa D-20**: được đổi tài khoản của khoản thu/chi trong cùng loại tiền (domain đã kiểm tra lại số dư); vẫn không đổi loại giao dịch, không đổi tài khoản của giao dịch chuyển.
- **Hoàn tác xóa** nhiều bước (`txn.undoStackMax`); **xung đột phiên bản** khi sửa → tải lại + nạp lại biểu mẫu.
- Chuỗi i18n mới đều `pending: true` (cần duyệt). Cần thử trên máy thật: luồng nhập nhanh, nút ngày nhanh.

## D-63 — Rà soát luồng Ngân sách
- **Múi giờ**: thêm `timezone` (mặc định `Asia/Ho_Chi_Minh`); `localToday` dùng `Intl` theo múi giờ này (không có Intl/múi giờ sai thì quay về giờ máy). `Clock.today` mặc định của tầng dữ liệu vẫn là UTC — ứng dụng luôn truyền `today` riêng; chỉ test dùng mặc định.
- **Mức cảnh báo**: thêm `reached`; "vượt" khi `overMinor > 0` (trước đây đúng bằng hạn mức đã bị gọi là "vượt"). Ngưỡng vẫn từ `budgetWarnThresholds`.
- **Tỷ giá**: `BudgetProgress.fxNotes` (từ `expenseByCategory(..., notesOut)`); UI chỉ nhắc, số liệu vẫn bỏ qua khoản thiếu tỷ giá như báo cáo.
- **Danh mục lưu trữ**: `saveBudget` cho giữ danh mục đã có sẵn trong phạm vi của chính ngân sách đó; thêm danh mục lưu trữ mới vẫn bị từ chối.
- **Cảnh báo vượt mức** chủ động: sau khi lưu chi (so sánh trước/sau theo `crossed`), thẻ ở Trang chủ. Không có thông báo đẩy (chưa làm).
- **Sao chép tháng trước** (`PlanService.copyBudgets`, không tạo trùng); ngân sách vẫn theo tháng lịch, không tự gia hạn.
- Hoàn tiền vào tháng khác tháng gốc làm giảm chi của tháng hoàn (theo ngày giao dịch, nhất quán báo cáo) — có thể ra số âm; giữ nguyên.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-64 — Rà soát Định kỳ, Nợ, Mục tiêu, Tài sản
- **Định kỳ**: thêm `recurring.autoCatchUpMax` (31). Khi bị lỡ nhiều hơn, chỉ các lần gần nhất được tự ghi; lần cũ hơn thành "chờ xác nhận" với mã `catch_up_limit` (không ghi hàng loạt âm thầm, không mất dữ liệu). Quy tắc tự `ended` khi `endDate <= hôm nay` và đã xử lý hết. `run()` bỏ qua quy tắc không có gì đến hạn (trước đây tính số dư toàn bộ giao dịch cho mỗi quy tắc ở mỗi lần nạp dữ liệu). Thêm `skipAllPending`. Ngày cuối tháng (29–31), tạm dừng/tiếp tục (không bù, D-06), không sinh trùng đã có test sẵn và được giữ nguyên.
- **Nợ**: `feeOfId` mở rộng nghĩa thành "khoản chi phụ đi kèm" (phí chuyển tiền hoặc tiền lãi trả nợ). Xóa/khôi phục khoản trả kéo theo lãi. `editTxn` từ chối đổi số tiền/tài khoản của khoản trả nợ (giao diện vốn đã không cho). Lãi trả nợ ghi **trước** v9 không có liên kết nên không đi cùng. Mã lỗi mới `repayment_exceeds_debt`.
- **Mục tiêu**: thêm `editGoal` (trước đây không sửa được tên/số tiền/hạn). Mã lỗi mới `target_date_past` (trước đây báo nhầm bằng `future_date`), `goal_paused`, `goal_archived`.
- **Tài sản**: không đổi. Ghi nhận: "ngừng sở hữu" tài sản không tạo giao dịch tiền thu về; người dùng tự ghi thu nhập/điều chỉnh nếu bán.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-65 — Rà soát Đăng nhập, Khóa app, Quên mật khẩu, Gia đình
- **Khóa app**: trước đây chỉ khóa khi mở app từ đầu, quay lại từ nền không khóa. Thêm cấu hình `security.autoLockSeconds` (60; 0 = khóa ngay), chỉ áp dụng khi người dùng đã bật khóa sinh trắc; chỉ tính trạng thái `background` (hộp thoại Face ID làm app `inactive`, không tính). Logic thuần ở `logic/session.ts`.
- **Mở khóa dự phòng bằng mật khẩu** (`AuthService.verifyPassword`, màn Unlock): trước đây nếu sinh trắc không dùng được (đổi thiết bị, tắt cờ, xóa vân tay đã đăng ký) chỉ còn đăng xuất. Sai mật khẩu dùng chung bộ đếm khóa tạm với đăng nhập.
- **Đổi mật khẩu / xóa tài khoản** trước đây cho nhập sai mật khẩu hiện tại vô hạn từ phiên đang mở → nay dùng chung bộ đếm khóa tạm (AUTH-BR-006). Lỗi hiển thị đúng (trước đây "trùng mật khẩu gần đây" hiện lỗi chung): `reauthErrorKey`.
- **Đặt lại mật khẩu**: (1) mã cũ chưa dùng có thể dùng lại sau khi mã mới đã đặt lại xong → nay mã mới thay mọi mã cũ, đặt lại xong vô hiệu mọi mã; (2) gửi lại quá sớm không còn báo `too_soon` (lộ email có tài khoản) mà im lặng giống email lạ — nút gửi lại ở giao diện vẫn bị khóa trong thời gian chờ.
- **Đăng xuất** xóa cờ khóa sinh trắc (trước đây người đăng nhập sau bị khóa theo thiết lập của người trước). Bật khóa sinh trắc cũng tôn trọng cờ `biometricLogin`.
- **Đăng ký**: lỗi email hiện ở ô email (trước đây hiện nhầm dưới ô mật khẩu).
- **Gia đình**: tài khoản đã xóa không còn hiện trong danh sách chia sẻ; chủ nhóm một mình xóa tài khoản thì đóng các lời mời đang chờ; thành viên không đủ quyền không còn thấy bộ đổi vai trò vô hiệu; chia sẻ tài khoản có hộp xác nhận nêu rõ nhóm sẽ thấy số dư và giao dịch gần đây.
- **Ghi nhận, không đổi** (cần backend): khóa đăng nhập theo email nên người khác có thể cố ý khóa tạm email của bạn trên cùng thiết bị; chưa có hết hạn phiên; chưa thu hồi phiên khác khi đổi mật khẩu (chưa đa thiết bị); lời mời bị thu hồi hiển thị "đã từ chối".
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-66 — Rà soát Báo cáo, Cài đặt và Quyền riêng tư
- **Báo cáo khớp số dư**: số liệu dựng từ cùng hàm của domain nên giao dịch đã xóa/hủy đã bị loại ở cả báo cáo lẫn số dư (có test). Phát hiện và sửa: (1) xóa một khoản chi để lại khoản hoàn tiền liên kết "mồ côi" — khoản hoàn vẫn giảm chi phí, lại không thuộc danh mục nào nên báo cáo lệch → nay xóa khoản chi **xóa mềm luôn các khoản hoàn liên kết** (cùng thời điểm), khôi phục khoản chi chỉ khôi phục các khoản hoàn bị xóa cùng lúc (khoản hoàn người dùng đã tự xóa trước đó không bị khôi phục); `negativeAfterDelete` tính cả khoản hoàn đi theo; (2) hoàn tiền ở kỳ sau kỳ chi có thể làm một danh mục âm và bị ẩn khiến bảng danh mục không cộng ra "Tổng chi" → thêm dòng "Hoàn tiền vượt chi trong kỳ" (`refundSurplusMinor`); dòng tổng ở bảng không còn ghi "100%".
- **Cầu nối số dư** (tab Báo cáo): `đầu kỳ + dòng tiền ròng + khác = cuối kỳ` luôn đúng. "Khác" gồm điều chỉnh số dư, chuyển khoản với tài khoản ngoài phạm vi (đã lưu trữ/không được chọn) và chênh lệch chuyển khác tiền tệ — những thứ không phải thu/chi nên không nằm trong dòng tiền ròng (REP-BR-007).
- **Ẩn số dư** trước đây chỉ áp dụng ở Trang chủ → nay áp dụng cho số dư/tài sản/nợ/dự báo ở Tài khoản, Chi tiết tài khoản, Tài sản & nợ, Dự báo, Báo cáo (số dư đầu/cuối kỳ) và số dư tài khoản gia đình chia sẻ. Số tiền của từng giao dịch, ngân sách và mục tiêu không bị che (không phải số dư). Tùy chọn vẫn là thiết lập của thiết bị, không theo người dùng.
- **Xóa tài khoản**: thêm dọn dấu vết xác thực (lịch sử băm mật khẩu, mã đặt lại, bộ đếm đăng nhập sai); dữ liệu tài chính vẫn chỉ xóa mềm theo quy tắc chung nên **vẫn nằm trên thiết bị** — lời nhắc trong màn xóa nay nói rõ và khuyên xuất dữ liệu trước. Việc xóa hẳn (quyền xóa dữ liệu theo quy định bảo vệ dữ liệu cá nhân) là quyết định cần Sang/pháp lý: nếu cần sẽ làm dạng cấu hình thời hạn lưu giữ, mặc định tắt.
- **Ghi nhận, không đổi**: xuất dữ liệu qua hộp chia sẻ gửi cả JSON dạng văn bản (dữ liệu rất lớn có thể vượt giới hạn của hệ điều hành; báo lỗi chung); chưa chặn chụp màn hình trên Android (chỉ có lớp che khi app xuống nền).
- Chuỗi i18n mới/đổi `pending: true`.

## D-67 — Rà soát Quản lý tài khoản
- **Lưu trữ tài khoản còn số dư**: số dư rời khỏi "Tổng số dư" ở Trang chủ nhưng vẫn nằm trong tài sản ròng (đúng thiết kế) — trước đây người dùng không được báo. Nay có hộp xác nhận nêu rõ số dư còn lại, số giao dịch định kỳ đang dùng tài khoản (sẽ không ghi được, chỉ báo lỗi khi đến hạn) và việc dừng chia sẻ (`LedgerService.archiveImpact`). Không chặn lưu trữ.
- **Tài khoản chia sẻ gia đình bị lưu trữ**: trước đây người khác vẫn thấy số dư. Nay lưu trữ tự dừng chia sẻ (đánh dấu `unshared_at`), bỏ lưu trữ không tự chia sẻ lại, và không chia sẻ được tài khoản đã lưu trữ (`account_archived`).
- **Số dư ban đầu**: sửa được khi tài khoản chưa có giao dịch nào (kể cả chuyển đến/đi); sau đó khóa và dùng "Điều chỉnh số dư" (có lý do, hiện ở báo cáo mục "Khác" — D-66). `updateAccount` ghi thêm `opening_minor`.
- **Thẻ tín dụng/số dư âm**: ràng buộc DB `opening_minor >= 0` giữ nguyên (không đổi lược đồ). Tài khoản cho phép âm nhập được số dư âm: tạo với 0 rồi ghi một khoản điều chỉnh có lý do "Số dư ban đầu (âm)" trong cùng giao dịch DB. Điều chỉnh số dư cũng nhận số âm khi tài khoản cho phép âm (trước đây không có cách đặt thẻ về mức nợ). Không thêm loại tài khoản "thẻ tín dụng" riêng, không có hạn mức/ngày sao kê — là tính năng mới, cần quyết định sản phẩm. Đã ghi vào [roadmap.md](docs/roadmap.md) (P1), chưa làm.
- **Tên tài khoản không trùng** (không phân biệt hoa thường) với tài khoản chưa lưu trữ, khi tạo, đổi tên và bỏ lưu trữ.
- **Không có tài khoản hoạt động**: màn Thêm giao dịch nay hướng dẫn thêm tài khoản thay vì hiện biểu mẫu không dùng được.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-68 — Rà soát Danh mục
- **Sửa giao dịch cũ khi danh mục/tài khoản đã lưu trữ** (lỗi nghiêm trọng): trước đây sửa mô tả/số tiền, khôi phục (kể cả "Hoàn tác" sau khi xóa) một giao dịch có danh mục hoặc tài khoản đã lưu trữ bị từ chối với thông báo sai. Nay lưu trữ chỉ chặn việc CHỌN danh mục/tài khoản đó cho giao dịch mới hoặc khi đổi sang nó (`LedgerCtx.keepArchived` gồm các mã vốn có của giao dịch đang sửa/khôi phục).
- **Mã lỗi mới `category_archived`** tách khỏi `category_mismatch` (trước đây báo "danh mục không phù hợp loại" dù thật ra là đã lưu trữ), `name_too_long`.
- **Danh mục mặc định**: ẩn/hiện được (trước đây không làm gì được nên danh sách chọn luôn đầy các mục không dùng); vẫn không đổi tên (CAT-BR-006). Là điều chỉnh CAT-BR-006: chỉ cấm đổi tên, cho phép lưu trữ.
- **Lưu trữ danh mục** có hộp xác nhận nêu số định kỳ đang chạy (sẽ không ghi được) và số ngân sách đang tính danh mục (giữ nguyên, D-63) — `categoryImpact`.
- **Khôi phục sao lưu vào máy mới**: danh mục mặc định mới nạp (id khác) trùng tên với danh mục trong bản sao lưu → nay danh mục mặc định chưa được dùng (giao dịch/định kỳ/ngân sách) và trùng loại+tên với bản sao lưu được xóa mềm; đã được dùng thì giữ nguyên. Danh mục khôi phục giữ cờ `isDefault` của bản sao lưu (trước đây luôn thành không mặc định).
- **Tên tài khoản/danh mục** tối đa `nameMaxLength` (40) ký tự, cấu hình được; ô nhập giới hạn theo cấu hình.
- Giao diện: nút "Hủy sửa", đổi loại thu/chi thì thoát chế độ sửa.
- **Ghi nhận, không làm**: chưa có "gộp danh mục" (chuyển giao dịch từ danh mục A sang B) — cần quyết định sản phẩm; ghi vào roadmap P1.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-69 — Rà soát Đa tiền tệ và Tỷ giá
- **Chuyển khoản giữa hai tài khoản khác tiền tệ** (trước đây giao diện chặn hẳn với "Hai tài khoản phải cùng loại tiền tệ" dù domain đã hỗ trợ `toAmountMinor`): nay chọn được; bắt buộc nhập **số tiền nhận** theo tiền tệ tài khoản nhận (tỷ giá thực tế do người dùng chốt, không đoán). Có nút "Dùng số gợi ý" tính từ tỷ giá hiện có qua tiền tệ gốc (`suggestCrossAmount`, thêm `convertInverse`); thiếu tỷ giá thì không gợi ý. Phí chuyển tiền vẫn tính theo tiền tệ tài khoản gửi. Màn Sửa giao dịch cũng sửa được số tiền nhận (trước đây sửa số tiền gửi sẽ làm tỷ giá thực tế đổi ngầm). Tên tài khoản kèm tiền tệ trong ô chọn khi có nhiều loại tiền.
- **Lỗi chọn tỷ giá**: nhập lại tỷ giá cùng ngày hiệu lực có thể không có tác dụng (so sánh không xác định khi cùng ngày) → nay cùng ngày thì bản nhập sau thắng (`listRates` sắp theo `as_of, rowid`).
- **Tỷ giá nhập nhầm**: lệch hơn `fxSuspiciousChangePct` (30%) so với tỷ giá hiện tại thì hỏi lại trước khi lưu. Tỷ giá nhập tay quá `fxStaleAfterDays` hiện dòng nhắc kiểm tra lại (chỉ nhắc; vẫn không coi là lỗi thời trong tính toán, CUR-BR-003).
- **Ghi nhận, không đổi**: mọi quy đổi (báo cáo kỳ cũ, ngân sách, tài sản ròng) dùng **tỷ giá hiện tại**, không dùng tỷ giá tại ngày giao dịch — đơn giản và luôn có số, nhưng báo cáo kỳ cũ của ngoại tệ thay đổi khi đổi tỷ giá; dự báo chỉ gồm tài khoản tiền tệ gốc. Cần quyết định sản phẩm nếu muốn tỷ giá theo ngày (ghi vào roadmap P1).
- Chuỗi i18n mới `pending: true`; một test cũ (chuyển khoản khác tiền tệ bị chặn) được cập nhật theo hành vi mới.

## D-70 — Rà soát Sao lưu và Khôi phục
- **Lỗ hổng**: khôi phục chỉ kiểm tra kiểu dữ liệu chứ không kiểm tra **nội dung**. Thử nghiệm xác nhận tệp bị sửa/hỏng vẫn được nhận: loại tài khoản lạ, số tiền âm hoặc 0, ngày "hôm qua"/2026-02-31, tiền tệ không hỗ trợ, tên trống, trạng thái mục tiêu lạ, hoàn tiền/phí/trả nợ trỏ tới bản ghi không tồn tại, chuyển khoản thiếu tài khoản nguồn (trước đây không kiểm tra `fromAccountId`), chuyển khoản khác tiền tệ không có số tiền nhận. Dữ liệu như vậy làm sai số dư/báo cáo hoặc làm sập màn hình sau khi đã ghi.
- **Sửa**: kiểm tra đầy đủ trước khi ghi (vẫn trong một giao dịch DB, lỗi thì không đổi gì, xem trước dùng cùng bộ kiểm tra): danh sách giá trị hợp lệ cho mọi trường phân loại; ngày/tháng có thật; số tiền dương hoặc không âm tùy loại (điều chỉnh: khác 0, có lý do); tham chiếu chéo (tài khoản, danh mục, giao dịch gốc/chính, khoản nợ) phải có trong tệp hoặc đã có trên máy; chuyển khoản khác hai tài khoản, khác tiền tệ thì bắt buộc có số tiền nhận (cùng tiền tệ thì không được có) — giống luật của sổ cái; tên không trống, tài khoản/danh mục không dài quá `nameMaxLength`; tiền tệ phải nằm trong danh sách cấu hình; tỷ giá là số thập phân dương. Một bản xuất thật (hoàn tiền, điều chỉnh, trả nợ kèm lãi, chuyển khoản) vẫn khôi phục giống hệt.
- **Tệp quá lớn**: dán/chọn tệp lớn hơn `restoreMaxChars` (20 triệu ký tự, cấu hình) bị từ chối trước khi phân tích, tránh treo máy.
- **Ghi nhận, không đổi**: (1) Khôi phục không áp hạn mức gói: Free khôi phục bản sao lưu của Premium vẫn nhận đủ quy tắc định kỳ — cần quyết định sản phẩm (nhập nhưng tạm dừng phần vượt?). (2) Bản xuất không chứa ngân sách/mục tiêu/quy tắc/danh mục đã xóa mềm, cài đặt (ẩn số dư, giao diện), nhóm gia đình và lời mời — khôi phục không dựng lại các phần này. (3) Xuất bằng bảng chia sẻ dạng văn bản (không phải tệp): dữ liệu rất lớn có thể bị ứng dụng nhận cắt bớt; tệp thật cần thêm thư viện hệ thống tệp, chưa làm. (4) Xuất không hỏi lại mật khẩu (đã có khóa tự động). (5) Bản ghi giao dịch giữ nguyên `createdBy/updatedBy` trong tệp.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-71 — Rà soát giới hạn gói Free/Premium
- **Đếm hạn mức không thống nhất**: tạo quy tắc định kỳ đếm cả quy tắc *tạm dừng* (mọi quy tắc chưa kết thúc), còn màn Premium và tên tham số miền (`activeCount`) chỉ đếm quy tắc *đang hoạt động* → người dùng thấy 4/5 nhưng vẫn bị chặn. Nay thống nhất: chỉ đếm quy tắc đang hoạt động (tạm dừng và kết thúc giải phóng chỗ).
- **Lách hạn mức**: tiếp tục (resume) quy tắc đã tạm dừng không kiểm tra hạn mức → tạm dừng, tạo thêm, rồi tiếp tục để vượt giới hạn. Nay tiếp tục cũng bị chặn bằng `limit_reached` khi đã đủ.
- **Hạn mức xuất báo cáo**: (1) đóng bảng chia sẻ mà không gửi đi (CSV) không còn bị trừ lượt; (2) bộ đếm được đọc lại ngay trước khi xuất thay vì tin số đang hiển thị.
- **Ghi nhận, không đổi** (cần backend/thanh toán thật hoặc quyết định sản phẩm): (1) Cờ `premiumMock` mặc định **bật** nên mọi người dùng đang là Premium — trước khi phát hành phải tắt hoặc nối thanh toán thật (đã thêm vào checklist). (2) Gói hiện tại là cấu hình của thiết bị, không phải của chủ nhóm gia đình: người tham gia nhóm dùng gói của chính mình để kiểm tra giới hạn thành viên. (3) Bộ đếm lượt xuất lưu cục bộ (SecureStore): cài lại ứng dụng hoặc xóa dữ liệu sẽ đặt lại, chỉ chặn được phía máy. (4) Hạ gói không xóa dữ liệu đang có (quy tắc/thành viên vượt hạn mức giữ nguyên, chỉ không tạo thêm). (5) Khôi phục sao lưu vẫn không áp hạn mức (xem D-70).

## D-72 — Rà soát Dự báo
- **Tính hai lần khoản định kỳ**: mặc định dự báo bật cả "định kỳ" và "chi tiêu trung bình", nhưng mức trung bình tính từ mọi khoản chi trong lịch sử, trong đó có các khoản đã sinh từ quy tắc định kỳ (tiền nhà…) — mà quy tắc đó lại được cộng riêng cho các ngày tới → số dư dự báo thấp hơn thực tế. Nay khi bật nguồn "định kỳ", trung bình chỉ tính khoản chi *linh hoạt* (loại khoản sinh từ quy tắc đang hoạt động). Quy tắc đã tạm dừng/kết thúc không được dự báo riêng nên khoản đã sinh của nó vẫn nằm trong trung bình.
- **Bỏ sót lần định kỳ chờ xác nhận**: lần đã đến hạn nhưng đang chờ xác nhận (chế độ hỏi, hoặc tự ghi lỗi) chưa nằm trong số dư và cũng không được dự báo (dự báo chỉ bắt đầu từ ngày mai) → bị bỏ sót. Nay được tính vào ngày đầu của dự báo (tổng và từng tài khoản, cảnh báo âm theo đó). Lần đã bỏ qua hoặc đã ghi thì không tính.
- **Ghi nhận, không đổi**: (1) "Ngân sách còn lại" đã gồm cả khoản định kỳ chưa tới hạn trong tháng nên bật cùng "định kỳ" có thể tính chồng một phần — vẫn lấy mức lớn hơn với chi tiêu trung bình như D-33, người dùng tự chọn nguồn. (2) Trung bình theo ngày chịu ảnh hưởng của khoản chi lớn bất thường trong cửa sổ lịch sử (chưa loại ngoại lệ) — cần quyết định sản phẩm nếu muốn dùng trung vị. (3) Tài khoản đã lưu trữ và ngoại tệ không nằm trong tổng (D-33/D-67). (4) Thu nhập định kỳ chỉ có khi khai báo quy tắc; không ước lượng thu nhập từ lịch sử.

## D-73 — Rà soát bằng thao tác thật trên bản web: ô nhập tiền và chip loại giao dịch
- **Hậu tố tiền không dùng cấu hình**: ô nhập tiền gõ "5tr", "45k" bị từ chối vì bộ đọc số dùng bảng hậu tố cố định chứ không phải `txn.amountSuffixes`. Nay `configureAmountSuffixes` nạp bảng từ cấu hình khi khởi động runtime; `parseAmountInput`/`parseSignedAmountInput` dùng chung bảng đó (vẫn nhận bảng truyền vào để kiểm thử).
- **Thông báo sai khi số không đọc được**: số không đọc được (chữ lạ, quá nhiều số lẻ) báo "số tiền phải dương" gây hiểu nhầm; nay dùng `error.amount_format` ở số dư đầu kỳ, tài khoản mới/sửa, trả nợ.
- **Chip loại giao dịch**: bấm lại đúng loại đang chọn (ví dụ "Chi tiêu") xóa tài khoản và danh mục đã chọn; nay bấm lại loại đang chọn không làm gì.

## D-74 — Đưa Đăng nhập/Đăng ký và Tổng quan sát canvas (c01_A, c03_A)
- **Lý do**: rà soát cho thấy màn đăng nhập/đăng ký chỉ có email + mật khẩu và Tổng quan thiếu chọn kỳ, ngân sách, giao dịch gần đây so với thiết kế.
- **Màn Chào (AUTH-01)**: route mới `(auth)/welcome` là điểm vào của người chưa đăng nhập (`Gate` chuyển về đây thay vì Đăng nhập). Chưa vẽ thẻ số dư minh họa của canvas (chi phí/lợi ích thấp).
- **Đăng ký (AUTH-02)**: thêm tên hiển thị (tùy chọn, tối đa `nameMaxLength`), hộp tích đồng ý Điều khoản/Chính sách (nút Tiếp tục chỉ bật khi đã tích), mắt hiện/ẩn mật khẩu. **Đăng nhập (AUTH-03)**: mắt hiện/ẩn mật khẩu, "Quên mật khẩu?" căn phải.
- **Lưu trữ**: migration 10 thêm `users.display_name`, `terms_accepted_at`, `terms_version` (chỉ thêm cột, không đổi dữ liệu cũ; người dùng cũ để trống). `AuthService.register(email, pw, { displayName, termsAccepted })` — tham số thứ ba tùy chọn nên cách gọi cũ không đổi; `AuthService.profile(userId)` đọc lại. Tên hiển thị **chưa** hiện ở đâu ngoài hồ sơ (chưa có màn dùng).
- **Điều khoản**: **[CẦN ĐIỀN]** nội dung và đường dẫn pháp lý. Cấu hình mới `legal.termsUrl`/`legal.privacyUrl` (mặc định `null` → tên văn bản in đậm, chưa là liên kết) và `legal.termsVersion` (ghi cùng thời điểm đồng ý). Không tự soạn điều khoản.
- **Tổng quan (HOME-01..03)**: chip kỳ mở `FilterSheet` dùng chung với Báo cáo (cùng kho `reportFilterStore`; Tổng quan bỏ lọc tài khoản, `showAccount=false`) → Thu/Chi theo kỳ qua `buildFilteredReport` (cùng công thức Báo cáo); số dư tổng vẫn là số dư hiện tại, không đổi theo kỳ. Thẻ "Ngân sách tháng" lấy **ngân sách tổng** (`homeBudget`), chỉ hiện khi xem theo một tháng và đã đặt ngân sách tổng — không bịa số. "Giao dịch gần đây" (`recentRows`, số dòng `home.recentCount` = 5, bỏ khoản phụ/đã xóa) + "Xem tất cả". Giữ nguyên cảnh báo ngân sách, nhắc định kỳ, tài sản ròng; bỏ danh sách tài khoản dài, thay bằng liên kết "N tài khoản".
- **Chưa làm so với canvas** (ghi nhận): ngưỡng "Tuần này" ở sheet chọn kỳ (Báo cáo chưa có kỳ tuần), thẻ số dư minh họa ở Chào, đăng nhập xã hội/2FA/xác minh email thật (cần backend).
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-75 — Màn Danh mục theo canvas c06 (CAT-01, CAT-02)
- **Giao diện**: danh sách có thanh tiêu đề (mũi tên quay lại, nút +), hai tab gạch chân Chi tiêu/Thu nhập, mỗi dòng có ô biểu tượng màu, nhãn "Mặc định" và mũi tên; mục "Danh mục đã lưu trữ" (bấm để mở/đóng), nút "Thêm danh mục chi/thu" ở cuối. Tạo/sửa là màn riêng `categories/edit`: loại cố định (không đổi sau khi tạo), tên, ô "Biểu tượng và màu" mở bảng chọn; lưu trữ/khôi phục chuyển vào màn sửa (giữ cảnh báo ảnh hưởng định kỳ/ngân sách). Hai thành phần dùng chung mới `PageHeader` và `UnderlineTabs` (sẽ dùng cho các màn khác).
- **Lưu trữ**: migration 11 thêm `categories.icon` và `categories.color` (cột tùy chọn, dữ liệu cũ không đổi). Danh sách biểu tượng, màu cho phép, biểu tượng dự phòng và kiểu của từng mã danh mục mặc định nằm ở cấu hình `categoryStyle` (không viết cứng). `createCategory`/`editCategory` từ chối giá trị ngoài danh sách (`invalid_input`); danh mục mặc định không đổi kiểu (CAT-BR-006).
- **Dữ liệu cũ**: danh mục chưa có kiểu vẽ bằng biểu tượng dự phòng và màu chọn theo mã băm của id (ổn định giữa các lần mở); danh mục mặc định đã có từ bản cũ được gán kiểu một lần lúc khởi động (`backfillDefaultCategoryStyles`, chỉ khi chưa có kiểu, so khớp theo tên và loại).
- **Sao lưu/khôi phục**: kiểu danh mục đi theo tệp; giá trị ngoài danh sách cấu hình bị bỏ (chỉ là hiển thị) thay vì làm tệp bị từ chối.
- **Chip chọn danh mục có biểu tượng**: form Thêm/Sửa giao dịch (kể cả chip danh mục phí), Ngân sách (theo danh mục), Quy tắc định kỳ và Onboarding dùng `categoryOption` → `Choice`/`MultiChoice` vẽ ô biểu tượng màu nhỏ cạnh tên (lựa chọn không phải danh mục không đổi).
- **Chưa làm** (ghi nhận): thông báo trùng tên cụ thể kiểu canvas ("Đã có danh mục chi tên …") — đang dùng thông báo chung "Tên này đã được dùng".
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-76 — Màn Tài khoản theo canvas c05 (ACC-01, ACC-02, ACC-03)
- **Danh sách (ACC-01)**: thanh tiêu đề (quay lại, nút +), "Tổng số dư" (chỉ tài khoản đang hoạt động, quy đổi về tiền tệ gốc, `accountList`), dòng có biểu tượng loại (Ngân hàng/Tiền mặt/Ví điện tử), loại, số dư, mũi tên; mục "Tài khoản đã lưu trữ" bấm để mở; nút "Thêm tài khoản" ở cuối. Bỏ nút Sửa/Lưu trữ trên từng dòng.
- **Chi tiết (ACC-02)**: route `accounts/[id]` nay là màn chi tiết (trước đây là form sửa): số dư hiện tại + nhãn loại, nút Chuyển và Điều chỉnh, giao dịch gần đây của tài khoản (`accountTxns`, gồm chuyển khoản hai phía; số dòng theo `home.recentCount`), "Xem tất cả giao dịch" (mở tab Giao dịch, chưa lọc sẵn theo tài khoản). Menu ⋮ chứa Sửa tài khoản và Lưu trữ/Khôi phục (giữ cảnh báo số dư còn lại, định kỳ, chia sẻ). Form sửa + điều chỉnh số dư chuyển sang `accounts/edit` (không đổi logic). "Chuyển" mở sẵn Chuyển khoản với tài khoản nguồn (tham số `transferFrom` của tab Thêm giao dịch); tài khoản đã lưu trữ không có hai nút này.
- **Tạo (ACC-03)**: ô chọn loại thành 3 thẻ có biểu tượng, công tắc "Cho phép số dư âm" trong thẻ kèm chú thích, lỗi tên (trống/trùng) hiện dưới ô tên, nút "Tạo tài khoản".
- **Chưa làm** (ghi nhận): banner giới hạn Free ("tối đa 3 tài khoản") — chưa có giới hạn số tài khoản trong cấu hình gói; thông báo trùng tên dùng câu chung; "Xem tất cả giao dịch" chưa lọc theo tài khoản.
- Thành phần mới: `RecentRowsCard` (dùng chung với Tổng quan), `AccountTile`. Chuỗi i18n mới `pending: true`.

## D-77 — Màn Ngân sách theo canvas c07 (BUD-01a/01b, BUD-02)
- **Danh sách (BUD-01)**: tiêu đề + nút +; chip tháng mở sheet chọn tháng (số tháng quá khứ/tương lai lấy từ cấu hình `budgetMonths`, thay cho hai mũi tên) kèm "Hàng tháng · 01–31/12"; thẻ **Ngân sách tổng** (số đã chi lớn, "đã chi trong …", thanh tiến độ, "Còn …"/"Vượt …", "Còn N ngày" — N không tính hôm nay, ẩn khi tháng đang xem không chứa hôm nay); danh sách **Theo danh mục** có ô biểu tượng màu (danh mục đầu trong phạm vi; ngân sách nhiều danh mục nối tên và dùng chung một ô), nhãn mức "Sắp vượt · 93%", "Vượt 20%" (% vượt tính trên hạn mức), "Đã dùng hết · 100%", mức bình thường chỉ hiện %. Mức vẫn có chữ, không chỉ màu. Công thức tiến độ không đổi (`budgetProgress`); logic mới ở `logic/budgetVm.ts` (`budgetOverview`, `daysLeftInMonth`, `monthSpanLabel`, `levelBadgeText`).
- **Sửa/Xóa**: chạm vào thẻ/dòng để mở màn sửa; **nút Xóa chuyển sang màn sửa** (kèm hộp xác nhận, vẫn xóa mềm) vì canvas không có nút trên từng dòng. Màn sửa có thanh tiêu đề quay lại.
- **Giữ nguyên**: "Sao chép từ tháng trước" khi tháng trống, cảnh báo trùng danh mục (BUD-BR-013), ghi chú tỷ giá.
- **Chưa làm** (ghi nhận): biểu mẫu tạo kiểu canvas (tab Tổng/Theo danh mục dạng phân đoạn, số tiền lớn, dòng chọn Danh mục/Kỳ áp dụng/Cảnh báo — cần quyết định có cho chỉnh kỳ áp dụng và ngưỡng cảnh báo theo từng ngân sách không, hiện ngưỡng là cấu hình chung); thông báo trùng danh mục ngay dưới ô số tiền; banner giới hạn Free "3/3 ngân sách" (BUD-02b, chưa có giới hạn số ngân sách trong cấu hình gói).
- Cấu hình mới `budgetMonths {back:12, ahead:3}`. Chuỗi i18n mới `pending: true`.

## D-78 — Màn Hoạt động theo canvas c04 (ACT-01..03)
- **Danh sách (ACT-01)**: giao dịch nhóm theo ngày (`groupByDay`): tiêu đề "Hôm nay · 05/12", "Hôm qua", "Thứ Ba · 01/12" (khác năm hiện tại ghi đủ năm) kèm **tổng thu−chi của ngày**; tổng chỉ cộng thu/hoàn tiền/chi bằng tiền tệ gốc (chuyển khoản, điều chỉnh và ngoại tệ không cộng — không quy đổi để khỏi bịa số), ngày không có khoản nào để cộng thì ẩn tổng. Mỗi dòng có ô biểu tượng (danh mục thu/chi dùng `CategoryTile`, chuyển khoản/hoàn tiền/điều chỉnh/trả nợ dùng biểu tượng theo loại), tiêu đề (ghi chú, nếu không có thì tên danh mục/loại), dòng phụ (danh mục · tài khoản, hoặc A → B) và số tiền có dấu. Phân trang "Tải thêm" giữ nguyên.
- **Tìm kiếm (ACT-02)**: biểu tượng kính lúp mở thanh tìm (mũi tên thoát, ô tìm viền màu chính), gợi ý "Tìm theo ghi chú, danh mục và tài khoản." khi chưa gõ, "N kết quả" khi có từ khóa; thoát thì xóa từ khóa.
- **Bộ lọc (ACT-03)**: biểu tượng bộ lọc (chấm báo khi đang lọc) mở sheet: Loại (kể cả Hoàn tiền), Tài khoản, Danh mục (thu/chi trùng tên như "Khác" ghi kèm loại), khoảng ngày Từ/Đến (DD/MM/YYYY, gồm cả hai đầu, "từ" không sau "đến"); Đặt lại/Áp dụng. Ngoài ra vẫn có hàng chip loại nhanh (Tất cả/Chi/Thu/Chuyển) và nút "Xóa bộ lọc".
- **Xóa giao dịch chuyển sang màn sửa** (theo ACT-04: dòng không còn nút thùng rác): nút Xóa ở cuối màn sửa (cả giao dịch không sửa được như điều chỉnh/trả nợ), giữ nguyên hộp xác nhận, ghi chú hệ quả (trả nợ, phí đi kèm, số dư âm — D-09) và xóa mềm; **Hoàn tác** vẫn hiện ở đầu Hoạt động nhờ ngăn xếp dùng chung (`undoStore`, `useTxnDelete`). Màn sửa có thanh tiêu đề quay lại.
- **Chưa làm** (ghi nhận): chip tháng ở danh sách (đã có khoảng ngày trong sheet); màn **Chi tiết thu/chi (ACT-04)** — mới là màn sửa, thiếu thẻ tóm tắt (biểu tượng, số tiền lớn, thứ ngày), "Đã hoàn/Còn có thể hoàn", "Lịch sử thay đổi", nút "Hoàn tiền khoản này" và nút Sửa/Xóa ngang hàng; nút Sửa/Xóa trực tiếp trên dòng (vuốt) không làm; dòng giao dịch tách riêng khoản phí đi kèm chưa gộp.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-79 — Màn Cài đặt (tab) theo canvas c14 (SET-01)
- **Thẻ hồ sơ**: ô chữ cái đầu, tên, email và nhãn gói (Premium/Miễn phí theo `currentPlan(cfg)`). Tên là tên hiển thị người dùng nhập lúc đăng ký (D-74); chưa có thì dùng phần trước "@" của email — không bịa tên (`profileCard`). Chưa có ảnh đại diện.
- **Danh sách gom nhóm có biểu tượng** (thay 11 nút viền): nhóm "Quản lý tài chính" (Tài khoản kèm "N tài khoản" — chỉ đếm tài khoản đang hoạt động, Danh mục, Tài sản ròng, Giao dịch định kỳ, Mục tiêu, Dự báo, Tỷ giá) và nhóm "Tài khoản và cài đặt" (Gói của tôi kèm tên gói, Gia đình, Hiển thị/bảo mật/dữ liệu, công tắc khóa sinh trắc theo cờ cấu hình). "Đăng xuất" là dòng đỏ riêng ở cuối. Thành phần mới `SettingsGroup`/`SettingsRow`.
- **Giữ nguyên**: màn con "Hiển thị, bảo mật và dữ liệu" (`/settings`) vẫn chứa giao diện, ẩn số dư, đổi mật khẩu, xuất/khôi phục dữ liệu và Xóa tài khoản (đã nằm gần cuối, tách khỏi các lối đi thường dùng).
- **Chưa làm** (ghi nhận): màn con Hồ sơ cá nhân (SET-02: sửa họ tên, số điện thoại tùy chọn, ảnh đại diện — chưa có cột/luồng sửa hồ sơ và lưu ảnh), Bảo mật (SET-03: Khóa ứng dụng, Thiết bị và phiên đăng nhập — chưa có quản lý phiên/thiết bị), Đổi mật khẩu theo SET-04 (có màn nhưng chưa dựng lại giao diện, thiếu ô nhập lại mật khẩu mới và thanh nhắc), Thông báo (chưa có tính năng); Tài sản và Khoản nợ đang gộp một dòng "Tài sản ròng"; ngày "Lần đổi gần nhất" của mật khẩu chưa hiển thị.
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-80 — Màn Tài sản ròng theo canvas c10 (NW-01..03)
- **Thẻ tổng (NW-01)**: thanh tiêu đề quay lại; số Tài sản ròng lớn (đỏ khi âm), "Tính đến DD/MM/YYYY · Cách tính"; khi âm hiện thẻ nhắc "Nợ đang lớn hơn tiền và tài sản. Đây là số liệu thật, không phải lỗi." (NW-BR-009/010); thẻ ba dòng có ô biểu tượng: Tiền (tài khoản, kèm số tài khoản đang hoạt động, bấm vào mở Tài khoản), Tài sản (số tài sản đang sở hữu), Khoản nợ (số khoản còn dư nợ, kể cả đã lưu trữ vì vẫn nằm trong Tài sản ròng — NW-BR-012); biểu đồ "Lịch sử N tháng" (`netWorthHistoryMonths`) và liên kết "Xem lịch sử và các mốc". Công thức không đổi (`netWorth`, `netWorthHistory`); logic mới `wealthBreakdown`, `historyRows` trong `logic/wealthVm.ts`.
- **Cách tính (NW-02)**: sheet đáy với công thức "Tiền + Tài sản − Khoản nợ" và **bảng số thật của người dùng** (canvas dùng số ví dụ; số thật không bịa và theo tùy chọn ẩn số dư), kèm ghi chú tiền trong tài khoản chỉ tính một lần, nút "Đã hiểu".
- **Lịch sử (NW-03)**: route mới `wealth/history`: chip khoảng (6/12/24 tháng, cấu hình mới `netWorthHistoryRanges`), biểu đồ, các mốc cuối mỗi tháng dạng thẻ ("Cuối tháng 11/2026 · Chụp ngày 30/11/2026", tháng hiện tại ghi "đến hôm nay"). Thay danh sách chữ thô ở màn chính.
- **Danh sách Tài sản/Khoản nợ** (giữ ở màn này): tiêu đề mục kèm nút +, dòng có ô biểu tượng, bấm được kèm mũi tên; thay hai nút "Thêm …" và nút Quay lại cuối trang.
- **Chưa làm** (ghi nhận): chip "Tất cả" (canvas) — chỉ có 6/12/24 tháng vì dữ liệu lịch sử tính lại theo tháng, không có "từ đầu"; biểu đồ vẫn là cột (canvas là đường có vùng tô — chưa có thành phần biểu đồ đường); dòng Tài sản/Khoản nợ ở thẻ tổng chưa bấm đi tới danh sách riêng (NW-04/05, danh sách đang nằm cùng màn bên dưới); trạng thái trống (chưa có tài sản/nợ) và các màn Chi tiết/Thêm/Sửa tài sản, khoản nợ chưa so với canvas c08/c09.
- Cấu hình mới `netWorthHistoryRanges [6, 12, 24]`. Chuỗi i18n mới `pending: true`.

## D-81 — Tài sản và Khoản nợ theo canvas c08/c09 (AST-01..04, LIA-01..04)

- Danh sách riêng `wealth/assets`, `wealth/liabilities` (tổng, hàng có biểu tượng loại, "Còn N%", trạng thái trống có nút Thêm); màn Tài sản ròng chỉ còn 3 dòng tổng hợp dẫn sang.
- Biểu tượng/màu theo loại lấy từ cấu hình `wealthTypeStyle` (không hard-code); loại lạ dùng biểu tượng dự phòng.
- Thêm: `PageHeader`, chip loại có biểu tượng, nút "Lưu tài sản/Lưu khoản nợ", ghi chú AST-BR-008. Sửa: route mới `asset-edit`, `liability-edit` (tên, loại, ngày sở hữu / lãi suất, hạn) với `validateAssetEdit/validateLiabilityEdit`; giá trị và dư nợ vẫn chỉ đổi qua định giá / cập nhật dư nợ để giữ lịch sử.
- Chi tiết: thẻ tóm tắt (nhãn loại, số lớn, "Định giá ngày…" / thanh tiến độ "Đã trả N% gốc ban đầu X"), thẻ thông tin, nút chính mở form Cập nhật giá trị / Ghi nhận trả nợ; Sửa, Cập nhật dư nợ, Lưu trữ là nút phụ; lịch sử (hoàn tác) và lịch trả nợ giữ nguyên.
- **Chưa làm** (model chưa có trường, cần quyết định/migration): Giá mua và lãi/lỗ, Ghi chú tài sản, Đã trả lãi, Tài khoản trả mặc định; màn lịch sử định giá riêng; menu ⋮ (dùng nút); "Thanh lý" (đang là "Lưu trữ"). Hộp xác nhận dùng Alert nên chỉ kiểm được trên thiết bị.
- Chuỗi i18n mới đều `pending: true`.

## D-82 — Gia đình theo canvas c20/c22 (FAM-01..05, 10, 15..17, SET-10b)

- `family/index`: chưa có nhóm → màn giới thiệu (FAM-01: 3 điểm riêng tư, Tên nhóm, Tạo nhóm, "Tôi đã nhận lời mời"); đã có nhóm → danh sách thành viên (FAM-04: ảnh chữ cái, nhãn vai trò, mục "Đang chờ" gồm lời mời chờ/hết hạn), giữ phần Tài khoản chia sẻ, nhóm hành động Chuyển quyền / Giải tán / Rời nhóm.
- Màn mới: `family/invite` (FAM-02, thẻ chọn vai trò, lời mời đã gửi + Thu hồi), `family/invites` (FAM-03 nhận/từ chối, FAM-03b hết hạn), `family/member` (FAM-05 đổi vai trò + Gỡ), `family/transfer` (FAM-15).
- Hộp xác nhận giữa màn hình tự dựng (`ConfirmDialog`) thay Alert cho Rời nhóm, Chủ nhóm rời (FAM-17, dẫn sang chuyển quyền), Giải tán (FAM-16), Gỡ thành viên (FAM-10b) — kiểm thử được trên web. (Hộp xác nhận chia sẻ tài khoản bằng Alert đã được thay ở D-83 bằng bảng chọn tài khoản có nút Lưu chia sẻ.)
- Xóa tài khoản khi đang là Chủ nhóm (SET-10b): banner đỏ + hai lối vào chuyển quyền/giải tán, nút xóa bị khóa.
- Tên hiển thị tạm lấy từ email (chưa có hồ sơ tên); màu ảnh đại diện lấy từ token giao diện.
- Phần còn thiếu ở D-82 đã làm tiếp ở D-83 (xem bên dưới).
- Chuỗi i18n mới đều `pending: true`.

## D-83 — Hoàn thiện Gia đình: FAM-05..09, 11..14, GOAL-13, mã lời mời, gửi lại

- **Migration 12**: `family_members.can_view_shared`, `removed_reason`, `notice_seen_at`; `family_invites.code`; bảng mới `family_budgets`, `family_goals`, `family_contributions` (đóng góp hủy bằng `voided_at`, không xóa cứng). Cấu hình mới `inviteCodeLength` (8).
- **FAM-05**: công tắc "Xem tài khoản chung" lưu riêng từng thành viên và được áp khi xem (số dư, hoạt động, dashboard). "Thêm giao dịch" hiện theo vai trò (không đổi riêng); "Sửa giao dịch của người khác" khóa (chỉ Chủ nhóm).
- **Gửi lại** lời mời hết hạn (`resendInvite`: giữ email/vai trò/mã, hạn mới, vẫn tính giới hạn gói). **Mã lời mời**: sinh khi mời, hiện ở danh sách đã gửi; nhập mã ở màn Lời mời chỉ tìm được lời mời gửi tới email của mình (giữ ràng buộc theo email, D-34).
- **Ngày tham gia** và **tên hiển thị** (hồ sơ, rỗng thì phần trước @) lấy từ `FamilyService.view()`.
- **FAM-06/07** `family/shared`: tổng số dư (tiền tệ gốc), từng tài khoản kèm người chia sẻ và số người xem; bảng chọn tài khoản + "Lưu chia sẻ" (`setSharedAccounts`) thay Alert xác nhận. **FAM-13** `family/privacy`: dừng chia sẻ từng tài khoản, danh sách không bao giờ chia sẻ.
- **FAM-08/09**: chip chế độ Cá nhân/Gia đình + sheet trên Trang chủ (lưu qua SecureStore, `viewModePref`); chế độ Gia đình hiện dashboard (số dư chung, thu/chi tháng, chi theo thành viên, lối vào hoạt động và ngân sách).
- **FAM-11** `family/activity`: giao dịch trong tài khoản chung, lọc theo thành viên. **FAM-12** `family/budget` + `budget-edit`: hạn mức hằng tháng do Chủ nhóm đặt, đã dùng, chi theo danh mục. **GOAL-13** `family/goals`, `goal`, `goal-new`: mục tiêu chung, đóng góp theo thành viên, hủy đóng góp; chỉ Chủ nhóm tạo mục tiêu.
- **FAM-14**: thông báo "bị gỡ / nhóm đã giải tán" (một lần) ở màn Gia đình khi không còn nhóm; tự rời thì không có thông báo.
- **Giới hạn đã biết**: chuyển quyền cho người Chỉ xem gán thẳng Chủ nhóm. Chuyển giữa các thiết bị vẫn cần backend. (Bốn giới hạn khác của D-83 đã xử lý ở D-84.)
- Chuỗi i18n mới đều `pending: true`.

## D-84 — Gia đình: ghi giao dịch của thành viên, quy đổi tiền tệ, ngân sách theo danh mục, sửa/xóa mục tiêu
- **Ghi giao dịch vào tài khoản chung của người khác** (`family/txn-new`, nút "Thêm giao dịch" ở Tài khoản chung): cần quyền `create_txn` (Chỉ xem không có). Giao dịch nằm trong dữ liệu chủ tài khoản, danh mục lấy từ chủ tài khoản, `createdBy` = người ghi nên Hoạt động hiện đúng người ghi. Xóa giao dịch ở Hoạt động theo `canEditTxn` (sửa của mình / sửa mọi giao dịch), xóa mềm, có hộp xác nhận.
- **Quy đổi tiền tệ**: dashboard và ngân sách gia đình quy về tiền tệ gốc bằng tỷ giá của người xem (`sumInBase`); tài khoản thiếu tỷ giá bị loại khỏi tổng và hiện ghi chú theo từng loại tiền (không tự đoán tỷ giá).
- **Ngân sách theo danh mục** (migration 13 `family_budget_categories`): hạn mức tổng vẫn bắt buộc, hạn mức danh mục tùy chọn, tổng danh mục không vượt hạn mức tổng. Nhãn "Sắp vượt"/"Vượt hạn mức" theo `budgetWarnThresholds` trong cấu hình, không cứng.
- **Mục tiêu chung**: Chủ nhóm sửa tên/số tiền đích (`family/goal-edit`), xóa mềm, đóng góp cũ vẫn lưu.
- Còn lại: chuyển quyền cho người Chỉ xem gán thẳng Chủ nhóm; chia sẻ giữa thiết bị cần backend.
- Chuỗi i18n mới đều `pending: true`.

## D-85 — Dự báo (c19), Giao dịch định kỳ (c17), Tỷ giá và chọn tiền tệ (c18)
- **Chọn tiền tệ (CUR-01)**: `CurrencyPicker` — bấm mở bảng đáy có ô tìm theo mã hoặc tên (không phân biệt hoa thường và dấu), tiền tệ gốc đứng đầu, dấu chọn. Dùng ở Thêm tài khoản, Thêm tài sản, Thêm khoản nợ. Danh sách vẫn lấy từ cấu hình; thêm trường `currencies[].name` (tên tiếng Việt). Canvas có thêm JPY/KRW/SGD nhưng cấu hình hiện chỉ có VND/USD/EUR: **không tự thêm tiền tệ** (là quyết định kinh doanh, cần anh duyệt).
- **Tỷ giá (CUR-02)**: thẻ tiền tệ gốc, mỗi ngoại tệ một dòng có huy hiệu mã, "1 USD = 25.380 ₫", nguồn và ngày, nhãn trạng thái **Mới / Cũ N ngày / Nhập tay / Chưa có** (`rateStatus`, ngưỡng `fxStaleAfterDays`). Nhập tay mở ô nhập ngay tại dòng, vẫn có hỏi lại khi lệch quá `fxSuspiciousChangePct`. Tỷ giá nhập tay không bao giờ "Cũ" (CUR-BR-003) nhưng nhắc xem lại khi quá ngưỡng.
- **Giao dịch định kỳ (REC-01/03)**: tab Đang chạy/Tạm dừng/Đã kết thúc, thẻ "Dự kiến tháng" (thu/chi định kỳ, chỉ quy tắc đang chạy ở tài khoản tiền tệ gốc), dòng có biểu tượng danh mục, tần suất ("Hằng tháng · ngày 5"), nhãn Tự ghi/Hỏi trước, "Tiếp theo dd/mm"; bấm dòng để Sửa/Tạm dừng/Kết thúc. Lần chờ xác nhận có nhãn "Chờ xác nhận" hoặc "Không tự ghi được". Màn **lịch sắp đến hạn** mới (`recurring/calendar`): lưới tháng bắt đầu Thứ Hai, chấm đỏ/xanh kèm chú thích chữ và nhãn truy cập, danh sách theo ngày, chọn ngày để lọc.
- **Dự báo (FCS-01/02/03)**: thẻ số dư dự kiến có nhãn **Ước tính** và dấu "≈", biểu đồ đường thực tế (nét liền) rồi dự báo (nét đứt, vùng tô) có mốc Hôm nay, hai thẻ Thu/Chi dự kiến, banner số dư âm có biểu tượng, chi tiết theo tuần dạng Bảng/Biểu đồ (bấm tuần để xem các khoản đã biết và chi tiêu thường ngày), bảng giả định mở từ nút đầu trang (công tắc nguồn + tầm nhìn + Áp dụng). Thêm `forecastChartHistoryDays` (30) vào cấu hình; domain trả thêm `variablePerDayMinor`.
- **Sai khác còn lại**: FCS-04 (màn Cảnh báo số dư âm riêng có nút "Chuyển tiền vào…"), REC-02 (form tạo quy tắc dạng dòng chọn), REC-04 (xác nhận dạng bảng đáy, hiện vẫn là thẻ ngay trong danh sách), CUR-03 (chi tiết tài khoản ngoại tệ), CUR-04 (tiền tệ gốc và tổng quy đổi) chưa vẽ lại theo canvas; bản tối và biến thể B..E chưa so.
- Chuỗi i18n mới đều `pending: true`.

## D-86 — Cảnh báo số dư âm, định kỳ dạng dòng chọn, đa tiền tệ (c17/c18/c19)
- **Cảnh báo số dư âm (FCS-04/05)**: màn riêng `forecast-warning` (số dư hiện tại, khoản đến hạn làm âm, số dư dự kiến; nút "Chuyển tiền vào…" mở chuyển khoản có sẵn tài khoản nhận, "Xem tài khoản"). Banner ở Dự báo, Tổng quan và chi tiết tài khoản đều bấm được. Trạng thái trống (FCS-05) có thanh "Dữ liệu hiện có a/b ngày".
- **Đa tiền tệ (CUR-03/04/07, ACC-01b, HOME-01c)**: chi tiết tài khoản ngoại tệ có "≈ quy đổi", tỷ giá + ngày + nhãn Cũ, hoặc "Nhập tỷ giá" khi thiếu; màn `currency-total` liệt kê từng tiền tệ, tài khoản chưa có tỷ giá bị **loại khỏi tổng và báo rõ** (không đoán tỷ giá). Danh sách tài khoản và Tổng quan có liên kết sang màn này.
- **Định kỳ (REC-02/06)**: form tạo/sửa dạng dòng chọn (danh mục, tài khoản, lặp lại, bắt đầu, kết thúc) mở bảng đáy; bảng "Lặp lại" có Ngày/Tuần/Tháng/Năm, bước − +, lưới "Vào ngày" 1–31 và ghi chú ngày cuối tháng. Gợi ý nhanh (REC-09) lấy từ cấu hình `recurring.suggestions`.
- **Xác nhận dạng bảng đáy (REC-04)**: số tiền, tài khoản, **số dư sau khi ghi** (đỏ nếu âm); "Sửa số tiền lần này" chỉ áp cho lần đó, quy tắc giữ nguyên (REC-BR-005).
- **Chi tiết/lịch sử/lỗi (REC-05/07/08/10/10b)**: chi tiết quy tắc, hộp Tạm dừng / Kết thúc hẳn / Hủy, lịch sử các lần (chạm lần đã ghi mở giao dịch), màn xử lý lần lỗi (thiếu số dư: chuyển tiền vào; tài khoản đã lưu trữ: khôi phục, chọn tài khoản khác, tạm dừng). **Lưu ý**: lần chờ đã chụp snapshot nên "Đổi tài khoản của quy tắc" chỉ áp dụng các lần sau; lần hiện tại xử lý bằng Thử ghi lại hoặc Bỏ qua.
- **Tổng quan (HOME-01b)**: khối "Sắp đến hạn" (cấu hình `recurring.homeUpcomingMax` = 3).
- **Thêm giao dịch (TXN-02p/02c, CUR-05/06)**: dòng "Lặp lại" (Không/Hằng ngày/tuần/tháng/năm) cho giao dịch chi/thu: giao dịch ghi ngay, quy tắc định kỳ bắt đầu từ **kỳ kế tiếp**, cách ghi lấy từ cấu hình mới `recurring.defaultMode` (cũng dùng cho form quy tắc). Nếu tạo quy tắc lỗi (ví dụ hết giới hạn gói) thì giao dịch vẫn được giữ và báo lỗi. Chip tiền tệ của tài khoản cạnh ô số tiền, tài khoản ngoại tệ có "≈ quy đổi" hoặc "Chưa có tỷ giá". Chuyển khoản khác tiền tệ (CUR-05/06) đã có sẵn: gợi ý số tiền nhận theo tỷ giá, có test.
- **Chi tiết giao dịch (ACT-04b)**: giao dịch do quy tắc sinh ra có nhãn "Từ định kỳ" và liên kết sang quy tắc.
- **Đã chụp và so (sáng và tối)**: form định kỳ, bảng danh mục/lặp lại, xác nhận bảng đáy, chi tiết, hộp tạm dừng, lịch sử, cảnh báo số dư âm, Tổng quan. Bản tối đọc được, không lỗi tương phản rõ. Màn lỗi lần định kỳ (REC-10/10b) và tổng quy đổi nhiều tiền tệ chưa chụp được qua harness (cần dữ liệu lỗi/ngoại tệ), mới có test logic.
- **Khác canvas còn lại (nhỏ)**: nút "Lưu quy tắc" cuộn theo trang thay vì ghim đáy; bảng xác nhận chưa có biểu tượng danh mục và "Bỏ qua lần này" là nút viền thay vì liên kết chữ.
- **Chưa làm (biến thể C..E của c17, B của c18, c19)**: LIA-11 lịch trả nợ, LIA-12 kế hoạch tất toán, LIA-02b, GOAL-10 cột mốc, GOAL-12 dự phóng, GOAL-02p, TXN-10, REP-04b, GBR-01, SET-11. Domain đã có sẵn phần tính cho LIA-11/12 và GOAL-10/12.
- **Đổi tài khoản của quy tắc (REC-10)**: lần chờ đã chụp tài khoản cũ nên chỉ áp dụng các lần sau; lần hiện tại dùng Thử ghi lại hoặc Bỏ qua (giữ đúng REC-BR-005).
- **Cần anh quyết (không tự đặt)**: LIA-13 nhắc nợ, GOAL-11 tự góp, CUR-08 đổi tiền tệ gốc, thêm JPY/KRW/SGD.
- Chuỗi i18n mới đều `pending: true`.

## D-87 — Chi theo danh mục có thanh tỷ lệ theo màu (REP-02a, c12)
- Dạng Biểu đồ: thanh chồng ngang chia theo số tiền từng danh mục, rồi thẻ danh sách có ô màu, tên, số tiền và thanh 8px theo màu danh mục (độ dài so với danh mục lớn nhất, như canvas). Màu lấy từ kiểu danh mục trong cấu hình (`categoryLook`), không đặt cứng. Thanh chồng có nhãn truy cập liệt kê tên và tỷ lệ; dạng Bảng giữ nguyên (REP-BR-003).
- Đã chụp bản sáng, so với canvas c12: khớp. Chưa chụp bản tối của riêng màn này.

## D-88 — Form tài sản, nợ, mục tiêu dạng dòng chọn có biểu tượng
- Thêm hai thành phần dùng chung trong `formRows`: `TypeRow` (loại có biểu tượng màu, bấm mở bảng đáy chọn loại từ cấu hình) và `DateRow` (ngày DD/MM/YYYY, bấm mở bảng đáy có ô nhập, báo lỗi ngay trong bảng, có "Xóa ngày" khi không bắt buộc).
- Áp dụng cho Thêm/Sửa tài sản (loại, ngày), Thêm/Sửa khoản nợ (loại, ngày đến hạn), Mục tiêu (hạn đặt mục tiêu); tiền tệ dùng `CurrencyPicker` đã có. Tên và số tiền giữ ô nhập như canvas. Logic kiểm tra và dữ liệu không đổi. Form định kỳ đã làm ở D-86, form tài khoản ở bước Tài khoản.
- Đã chụp bản sáng (tài sản, bảng loại, lỗi ngày, nợ, mục tiêu); chưa chụp bản tối và các màn Sửa. Mục tiêu vẫn dùng tiêu đề trang không có nút quay lại như trước (chưa sửa).
- Chuỗi i18n mới (`form.done`, `form.date.clear`, `form.date.none`) đều `pending: true`.

## D-89 — Tài sản ròng đường, Mục tiêu 4 trạng thái, Chi tiết thu/chi, Bảo mật, Lịch trả nợ/Tất toán, Lịch sử định giá, PageHeader
- Tài sản ròng (c10): biểu đồ đường có vùng tô (`NetWorthLine`), chip "Tất cả" (số tháng tối đa `netWorthHistoryAllMax`, mặc định 60).
- Mục tiêu (c11): danh sách theo tab trạng thái, chi tiết có cột mốc và dự phóng (`goalVm`, domain `projectCompletion`); dùng PageHeader.
- Hoạt động (c04): màn Chi tiết thu/chi (ACT-04), chip tháng, lọc sẵn theo tài khoản. **Bỏ qua ACT-08** (lịch sử thay đổi — chưa có dữ liệu).
- Cài đặt (c14): Đổi mật khẩu (SET-04), Bảo mật (SET-03; hiện sinh trắc học và ngày đổi mật khẩu gần nhất). **Bỏ qua** thiết bị/phiên đăng nhập (cần backend). SET-02 (điện thoại/ảnh đại diện) chờ quyết định.
- Nợ (c17): Lịch trả nợ LIA-11 (`wealth/liability/schedule`), Phương án tất toán LIA-12 (`payoff`, logic `liabilityPlan`). **Bỏ qua** "Tạo quy tắc nhắc trả nợ" (LIA-13 chờ quyết định) và "Dùng phương án này"; chưa tính phí tất toán sớm (ghi chú trên màn). Ngày kỳ lấy theo ngày đến hạn đã nhập.
- Tài sản (c08): màn Lịch sử định giá riêng (đường + chênh lệch từng lần, hủy lần cập nhật). Menu ⋮ (`ActionMenu`) cho chi tiết tài sản và nợ (Sửa, Lưu trữ/Khôi phục).
- PageHeader cho Khôi phục dữ liệu, Gói dịch vụ và các màn báo cáo con (bỏ nút "Quay lại" cuối trang). Màn đăng nhập/đăng ký/quên mật khẩu và các tab chính giữ như cũ (không phải màn con).
- Chưa làm: chụp màn hình sáng/tối cho các màn mới, rà bản tối và biến thể B/C của c02/c15/c16/c21 (chưa so với canvas).
- Chuỗi i18n mới đều `pending: true`.

## D-90 — Phí tất toán sớm và kế hoạch trả thêm của khoản nợ
- Khoản nợ có hai trường tùy chọn mới: `earlyFeePct` (người dùng tự nhập %, không có số mặc định; form Sửa khoản nợ) và `payoffExtraMinor` (nút "Dùng phương án này" ở màn Tất toán; có nút "Bỏ phương án"). Migration 14, đã nối vào kho dữ liệu, dịch vụ, khôi phục.
- Phí = % × số trả thêm (số trả thêm × số kỳ, tối đa dư nợ). Đây là giả định của mình vì tài liệu chưa chốt cách tính; màn ghi "ước tính". Nếu trừ phí mà không còn lợi thì báo thay vì khoe số tiết kiệm.
- Kế hoạch chỉ được lưu và hiện ở chi tiết nợ, không tự tạo giao dịch hay đổi dư nợ.
- **Chưa làm LIA-13** (nhắc trả nợ định kỳ): quy tắc định kỳ chỉ có loại thu/chi; tạo quy tắc chi sẽ trừ tài khoản mà không giảm dư nợ, làm Tài sản ròng sai. Cần mở rộng domain (loại "trả nợ" gắn khoản nợ) — giai đoạn riêng.
- **Chưa làm ACT-08, SET-03 thiết bị/phiên** (như đề xuất: hoãn). Form Thêm khoản nợ chưa có ô phí (chỉ có ở Sửa).
- Ghi các việc chưa làm vào `docs/roadmap.md` (mục "Việc chưa làm sau D-90").
- Chuỗi i18n mới `pending: true`.

## D-91 — Trả nợ định kỳ (LIA-13)
- Quy tắc định kỳ có loại thứ ba `debt` (gắn `liabilityId`, migration 15). `amountMinor` là tổng gốc + lãi mỗi kỳ; `categoryId` là danh mục chi của tiền lãi.
- **Luôn chế độ "hỏi trước"** (domain từ chối `auto`; màn hình ẩn lựa chọn): trả nợ làm giảm dư nợ và số tiền chỉ là ước tính nên không tự ghi. Đây là quyết định của mình, ghi để anh duyệt; muốn cho tự ghi thì cần thêm bước chống ghi vượt dư nợ.
- Khi xác nhận một kỳ: tách gốc/lãi theo **dư nợ và lãi suất lúc xác nhận** (`splitDebtPayment`: lãi tháng = dư nợ × lãi suất năm / 12, không vượt số trả, gốc không vượt dư nợ; không có lãi suất thì toàn bộ là gốc), rồi dùng đường trả nợ chung (`repayDebt`): giao dịch trả nợ giảm dư nợ + khoản chi lãi, ghi lịch sử dư nợ. Giao dịch ghi **theo ngày xác nhận** (không theo ngày đến hạn) để lịch sử dư nợ không bị lùi ngày. Có thể đổi số tiền riêng lần đó; bỏ qua không đổi dư nợ. Trả hết thì khoản nợ chuyển đã tất toán và các kỳ sau không xác nhận được.
- Số tách trong bảng xác nhận là ước tính theo cách trên, có thể khác số thực của ngân hàng (anh sửa bằng cách đổi số tiền riêng lần đó hoặc "Cập nhật dư nợ").
- Tạo từ màn Lịch trả nợ (nút "Tạo nhắc trả nợ định kỳ", điền sẵn tên, số tiền kỳ đầu, ngày kỳ tới; mỗi khoản nợ một nhắc đang chạy); sửa/tạm dừng/kết thúc dùng màn Định kỳ có sẵn. Tài khoản chọn được là tài khoản cùng tiền tệ với khoản nợ.
- Dự báo, lịch tháng, tổng thu/chi dự kiến coi trả nợ như khoản chi (sửa cả chỗ trước đây coi mọi loại không phải chi là thu).
- Khôi phục: quy tắc `debt` phải trỏ tới khoản nợ có trong tệp, nếu không từ chối (`corrupt`).
- Đã thêm sau: nhãn "Trả nợ" trong danh sách và chi tiết quy tắc định kỳ; ô "Phí tất toán sớm" ở form Thêm khoản nợ (trước chỉ có ở Sửa).
- Chưa làm: chụp màn hình; nhãn "Trả nợ" ở lịch tháng và bảng chờ xác nhận.
- Chuỗi i18n mới `pending: true`.
