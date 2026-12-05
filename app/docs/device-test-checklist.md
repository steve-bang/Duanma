# Checklist kiểm thử trên máy thật

Chạy trên **ít nhất một iPhone và một Android thật** (thêm máy cấu hình thấp nếu có). Test tự động chỉ phủ logic, không phủ các mục này. Ghi kết quả: ✓ / ✗ + ghi chú.

## Cài đặt và khởi động
- [ ] Cài mới: mở app → Onboarding đủ 6 bước, có "Bỏ qua" ở bước tùy chọn.
- [ ] Nâng cấp từ bản trước với dữ liệu thật: dữ liệu còn nguyên, migration chạy.
- [ ] Khởi động nguội: không nhấp nháy sai font quá lâu; quá 2,5 giây thì dùng font hệ thống.

## Font và giao diện
- [ ] Android: chữ Inter đúng độ đậm 400/500/600/700, không bị in đậm giả.
- [ ] iOS và Android: sáng/tối/theo hệ thống; chữ lớn theo cỡ chữ hệ thống không vỡ bố cục.
- [ ] Thanh tab 5 mục đúng; nút nổi (+) không che nội dung cuối danh sách; vùng an toàn (tai thỏ, thanh điều hướng).
- [ ] Máy màn hình nhỏ: các màn dài cuộn được, nút không bị cắt.

## Bàn phím và biểu mẫu
- [ ] Onboarding (iOS/Android, máy nhỏ): bàn phím không che ô Tên/Số dư/Ngân sách/Số tiền và nút Lưu.
- [ ] Onboarding: nhập sai rồi sang bước khác không còn thấy lỗi cũ; tắt app giữa bước Giao dịch đầu rồi mở lại, lưu lại không tạo giao dịch thứ hai.
- [ ] Quên mật khẩu: bàn phím không che ô nhập/nút; số lần thử, đếm ngược cập nhật mỗi giây.
- [ ] Ô nhập mã một lần: gợi ý mã từ SMS/email hoạt động (nếu có).
- [ ] Nhập số tiền, ngày DD/MM/YYYY; dán nội dung dài vào ô khôi phục.

## Xác thực
- [ ] Đăng ký → đăng nhập → khóa sau 5 lần sai (đúng 15 phút) → đặt lại mật khẩu gỡ khóa.
- [ ] Face ID/vân tay: bật, mở khóa, hủy, thất bại, đổi sinh trắc trong hệ thống.
- [ ] Quên mật khẩu bản **production**: nhận email thật, màn **không** hiện mã.
- [ ] Bản dev/preview: mã hiện đúng như thiết kế demo.

## Quyền riêng tư
- [ ] Ẩn số dư: nút mắt và Cài đặt; lưu sau khi mở lại app.
- [ ] Chuyển app: lớp che hiện trong màn hình đa nhiệm; iOS: lớp che có thoáng hiện khi hộp thoại Face ID mở (D-38).

## Dữ liệu
- [ ] Xuất dữ liệu JSON qua bảng chia sẻ (lưu vào Tệp/Drive/gửi mail).
- [ ] **Khôi phục:** chọn tệp bằng picker trên iOS và Android (Tệp, Drive); tệp lớn (hàng nghìn giao dịch) không treo; xem trước đúng số; khôi phục lại lần hai không nhân đôi; tệp sai/hỏng báo lỗi đúng.
- [ ] Máy mới: cài app, đăng ký, khôi phục từ tệp xuất ở máy cũ.

## Báo cáo
- [ ] Xuất CSV: mở được bằng Excel/Google Sheets, tiếng Việt không lỗi dấu, số khớp màn hình.
- [ ] Xuất PDF: tạo và chia sẻ được; bố cục đọc được; nhiều trang.
- [ ] Hạn mức xuất gói Free (3 lần/tháng) chặn đúng và đặt lại sang tháng mới.
- [ ] Bộ lọc kỳ/tài khoản, chuyển biểu đồ/bảng, xem giao dịch theo danh mục, biểu đồ 6 tháng.

## Hoạt động chính
- [ ] Định kỳ: tạo quy tắc hằng ngày bắt đầu từ vài ngày trước (chế độ hỏi) → có đủ số lần chờ, "Bỏ qua tất cả" dọn được; quy tắc có ngày kết thúc đã qua hiển thị "Đã kết thúc".
- [ ] Nợ: trả nợ kèm tiền lãi, xóa khoản trả → số dư tài khoản và dư nợ quay về như trước; hoàn tác thì cả hai quay lại.
- [ ] Mục tiêu: sửa số tiền mục tiêu xuống dưới số đã có → thành "Hoàn thành"; sửa lên lại → "Đang thực hiện".
- [ ] Ngân sách: đặt tháng này, ghi chi vượt 80% rồi 100% → có thông báo ngay; Trang chủ hiện thẻ "Ngân sách cần chú ý"; chi đúng bằng hạn mức hiện "Đã dùng hết".
- [ ] Sang tháng mới (hoặc chuyển tháng trên màn Ngân sách) → có nút "Sao chép ngân sách từ tháng trước".
- [ ] Lưu trữ một danh mục đang có trong ngân sách → vẫn sửa được hạn mức. Đổi múi giờ máy sang nước khác → ngày/tháng vẫn theo giờ Việt Nam.
- [ ] Thêm giao dịch: mở form → tài khoản/danh mục gần nhất đã chọn sẵn; gõ "50k" ra 50.000; nút Hôm nay/Hôm qua; lưu xong ở lại màn nhập với thông báo "Đã lưu".
- [ ] Gõ danh mục mới, cố ý để thiếu số dư → báo lỗi, vào Danh mục không thấy danh mục vừa gõ; sửa lại số rồi lưu được.
- [ ] Chuyển khoản có phí: phí vào đúng danh mục đã chọn; xóa giao dịch chuyển thì phí biến mất theo, hoàn tác thì cả hai quay lại.
- [ ] Sửa khoản thu đã được tiêu hết xuống số nhỏ → hiện cảnh báo "Số dư sẽ xuống dưới 0".
- [ ] Sửa giao dịch: đổi tài khoản; nút Nhân bản mở form điền sẵn; xóa hai giao dịch liên tiếp rồi hoàn tác từng cái.
- [ ] Thêm/sửa/xóa/khôi phục giao dịch; chuyển khoản; điều chỉnh số dư; hoàn tiền.
- [ ] Giao dịch định kỳ chạy khi mở app sau nhiều ngày; ngân sách cảnh báo 80%/100%.
- [ ] Ngoại tệ và tỷ giá; trả nợ.
- [ ] Gia đình: mời, chấp nhận, chia sẻ chỉ đọc (cần hai tài khoản/hai máy).

## Khóa app, mật khẩu, Gia đình (D-65)
- [ ] Bật khóa sinh trắc, đưa app xuống nền > 60 giây rồi mở lại: hiện màn mở khóa; dưới 60 giây: không khóa; Face ID không bị khóa lặp.
- [ ] Màn mở khóa: nhập mật khẩu đúng mở được; sai 5 lần thì tạm khóa kèm thông báo.
- [ ] Đổi mật khẩu thành mật khẩu gần đây: báo "trùng mật khẩu gần đây" (không phải lỗi chung); sai mật khẩu hiện tại nhiều lần bị tạm khóa.
- [ ] Quên mật khẩu: gửi lại nhiều lần, mã cũ không dùng được sau khi có mã mới.
- [ ] Đăng ký email sai/đã dùng: lỗi hiện dưới ô email. Đăng xuất rồi đăng nhập tài khoản khác: không bị khóa sinh trắc.
- [ ] Gia đình: chia sẻ tài khoản có hộp xác nhận; thành viên "chỉ xem" không thấy bộ đổi vai trò.

## Báo cáo và quyền riêng tư (D-66)
- [ ] Tab Báo cáo: số dư đầu kỳ + dòng tiền ròng + khác = số dư cuối kỳ (thử có điều chỉnh số dư và chuyển sang tài khoản đã lưu trữ).
- [ ] Hoàn tiền ở tháng sau tháng chi: bảng "Chi theo danh mục" có dòng "Hoàn tiền vượt chi" và cộng đúng Tổng chi.
- [ ] Xóa khoản chi có hoàn tiền: báo cáo và số dư cập nhật; khôi phục thì trở lại như cũ.
- [ ] Bật "Ẩn số dư": Tài khoản, Chi tiết tài khoản, Tài sản & nợ, Dự báo, số dư trong Báo cáo đều hiện chấm.
- [ ] Xóa tài khoản: lời nhắc nói rõ dữ liệu vẫn nằm trên thiết bị; đăng nhập lại bằng email cũ không vào được tài khoản đã xóa.

## Quản lý tài khoản (D-67)
- [ ] Lưu trữ tài khoản còn số dư/đang dùng cho định kỳ/đang chia sẻ: hộp xác nhận nêu đủ; Tổng số dư giảm, tài sản ròng không đổi.
- [ ] Tài khoản mới chưa có giao dịch: sửa được số dư ban đầu; sau khi có giao dịch hiện lời nhắc dùng "Điều chỉnh số dư".
- [ ] Thẻ tín dụng: bật "Cho phép số dư âm", tạo với -5.000.000 → số dư đúng, có khoản điều chỉnh trong Hoạt động; điều chỉnh về -2.000.000 được.
- [ ] Tạo hai tài khoản cùng tên: báo "Tên này đã được dùng". Lưu trữ hết tài khoản rồi mở Thêm giao dịch: có nút Thêm tài khoản.

## Danh mục (D-68)
- [ ] Lưu trữ một danh mục đã có giao dịch rồi sửa mô tả/số tiền giao dịch cũ: lưu được; xóa rồi Hoàn tác cũng được.
- [ ] Lưu trữ danh mục đang có định kỳ/ngân sách: hộp xác nhận nêu số lượng.
- [ ] Danh mục mặc định có nút Lưu trữ/Khôi phục, không có nút Sửa; danh sách chọn ở Thêm giao dịch ẩn mục đã lưu trữ.
- [ ] Máy mới: đăng ký, khôi phục sao lưu → danh mục không bị nhân đôi.
- [ ] Nhập tên danh mục/tài khoản dài hơn 40 ký tự: ô nhập chặn ở 40.

## Đa tiền tệ và tỷ giá (D-69)
- [ ] Có tài khoản VND và USD: Chuyển khoản VND → USD hiện ô "Số tiền nhận (USD)"; nút gợi ý chỉ hiện khi đã nhập tỷ giá; để trống bị chặn; lưu xong hai số dư đúng.
- [ ] Sửa giao dịch chuyển khoản khác tiền tệ: sửa được cả số tiền gửi và số tiền nhận.
- [ ] Màn Tỷ giá: nhập 25.000 rồi nhập lại 25.500 ngay trong ngày: tỷ giá hiện tại là 25.500; nhập 2.500 (lệch bất thường) thì hỏi lại.
- [ ] Tỷ giá nhập tay quá 7 ngày: có dòng nhắc kiểm tra lại.
- [ ] Ô chọn tài khoản có kèm (USD) khi có nhiều loại tiền.

## Sao lưu và khôi phục (D-70)
- [ ] Cài đặt → Xuất dữ liệu: bảng chia sẻ mở được; lưu vào Tệp/Drive, mở lại thấy JSON đủ nhóm dữ liệu.
- [ ] Khôi phục trên máy/tài khoản trống từ tệp vừa xuất: số dư, giao dịch (kể cả hoàn tiền, trả nợ, chuyển khoản khác tiền tệ) khớp máy cũ.
- [ ] Khôi phục lần hai cùng tệp: "không có gì mới", không nhân đôi.
- [ ] Sửa tay tệp (số tiền âm, ngày sai) rồi khôi phục: báo "tệp bị hỏng", dữ liệu không đổi.
- [ ] Chọn tệp không phải sao lưu (ảnh, văn bản tự do): báo đúng lỗi, không sập.

## Giới hạn gói (D-71)
- [ ] **Trước khi phát hành**: tắt cờ `premiumMock` (mặc định đang bật = mọi người dùng là Premium) hoặc nối thanh toán thật.
- [ ] Gói Free (tắt `premiumMock`): tạo đủ số quy tắc định kỳ thì không tạo thêm; tạm dừng một quy tắc thì tạo thêm được; tiếp tục lại khi đã đủ thì báo "đạt giới hạn".
- [ ] Màn Premium hiển thị số quy tắc đang dùng khớp với việc có tạo thêm được hay không.
- [ ] Xuất CSV: mở bảng chia sẻ rồi đóng mà không gửi thì lượt xuất trong tháng không tăng; xuất xong thì tăng 1.

## Dự báo (D-72)
- [ ] Có quy tắc định kỳ chi hàng tháng đã ghi nhiều tháng: bật cả "định kỳ" và "chi tiêu trung bình", số dư cuối kỳ không thấp hơn hợp lý (khoản định kỳ không bị trừ hai lần).
- [ ] Có một lần định kỳ đang chờ xác nhận: số dư dự báo ngày mai giảm/tăng đúng khoản đó; xác nhận xong thì dự báo không đổi thêm lần nữa.
- [ ] Quy tắc tạm dừng: không còn xuất hiện trong dự báo.

## Đăng nhập/Đăng ký và Tổng quan (D-73, D-74)
- [ ] Mở app lần đầu: màn Chào; "Tạo tài khoản" và "Tôi đã có tài khoản" đúng đích; đăng xuất quay về màn Chào.
- [ ] Đăng ký: nút Tiếp tục chỉ bật khi đủ email, mật khẩu và đã tích Điều khoản; mắt hiện/ẩn mật khẩu hoạt động; tên hiển thị để trống vẫn đăng ký được.
- [ ] Ô nhập tiền nhận "50k", "5tr"; bấm lại chip "Chi tiêu" khi đã chọn danh mục không làm mất danh mục.
- [ ] Tổng quan: chip kỳ mở sheet, đổi kỳ thì Thu/Chi đổi và Báo cáo cùng kỳ; thẻ ngân sách chỉ hiện khi xem theo tháng có ngân sách tổng; giao dịch gần đây đúng thứ tự, ẩn số dư thì ẩn cả số tiền từng dòng.

## Danh mục (D-75)
- [ ] Tab Chi tiêu/Thu nhập đổi đúng danh sách; dòng có biểu tượng + màu; nhãn "Mặc định" ở danh mục mặc định.
- [ ] Tạo danh mục: chọn biểu tượng và màu, lưu, quay lại danh sách thấy dòng mới; trùng tên hiện lỗi dưới ô tên.
- [ ] Mở danh mục mặc định: tên và biểu tượng không sửa được, vẫn lưu trữ/khôi phục được; lưu trữ danh mục đang dùng trong định kỳ/ngân sách có cảnh báo.
- [ ] Chip danh mục ở Thêm giao dịch, Ngân sách (theo danh mục), Định kỳ có biểu tượng đúng màu; chọn/bỏ chọn vẫn rõ (viền + nền).
- [ ] Nâng cấp từ bản cũ: danh mục mặc định cũ tự có biểu tượng/màu; danh mục tự tạo trước đó có biểu tượng chung, màu cố định mỗi lần mở.

## Tài khoản (D-76)
- [ ] Danh sách: tổng số dư đúng (không tính tài khoản đã lưu trữ), mỗi dòng có biểu tượng loại; ẩn số dư thì che cả tổng lẫn từng dòng.
- [ ] Chi tiết: "Chuyển" mở Chuyển khoản với tài khoản nguồn đã chọn; "Điều chỉnh" tới màn Sửa có phần điều chỉnh số dư; giao dịch gần đây gồm cả chuyển khoản vào/ra.
- [ ] Menu ⋮: Lưu trữ tài khoản còn số dư/định kỳ/chia sẻ có cảnh báo; tài khoản đã lưu trữ mở được từ mục "Tài khoản đã lưu trữ" và khôi phục được.
- [ ] Tạo: chọn loại bằng thẻ; trùng tên báo lỗi dưới ô tên.

## Ngân sách (D-77)
- [ ] Chip tháng mở sheet; chọn tháng khác đổi dữ liệu; tháng không chứa hôm nay không hiện "Còn N ngày".
- [ ] Thẻ tổng và từng dòng: nhãn "Sắp vượt"/"Vượt N%" đúng khi chi gần/quá hạn mức; thanh đổi màu cam/đỏ.
- [ ] Chạm một ngân sách để sửa; Xóa trong màn sửa có hộp xác nhận (Alert, chỉ thử được trên máy thật) và quay về danh sách.

## Hoạt động (D-78)
- [ ] Giao dịch nhóm theo ngày, tổng thu−chi từng ngày đúng (ngoại tệ/chuyển khoản không cộng); dòng có biểu tượng danh mục.
- [ ] Kính lúp: gõ không dấu vẫn tìm được; "N kết quả"; mũi tên thoát và xóa từ khóa.
- [ ] Bộ lọc: loại, tài khoản, danh mục, khoảng ngày (gồm cả hai đầu); chấm báo hiện khi đang lọc; Đặt lại xóa hết (giữ từ khóa).
- [ ] Xóa trong màn sửa có hộp xác nhận và ghi chú hệ quả; quay về Hoạt động thấy "Đã xóa giao dịch" + Hoàn tác khôi phục đúng (Alert chỉ thử được trên máy thật).

## Cài đặt (D-79)
- [ ] Thẻ hồ sơ hiện đúng tên hiển thị (hoặc phần trước "@" của email), email và gói; "Tài khoản" ghi đúng số tài khoản đang hoạt động.
- [ ] Mọi dòng mở đúng màn; công tắc khóa sinh trắc bật/tắt được, không điều hướng khi gạt; Đăng xuất về màn Chào.
- [ ] VoiceOver/TalkBack đọc "tiêu đề, dòng phụ" cho từng dòng.

## Tài sản ròng (D-80)
- [ ] Thẻ tổng đúng số; khi nợ lớn hơn tiền + tài sản thì số đỏ và có thẻ nhắc; "Cách tính" mở sheet, bảng số khớp ba dòng bên dưới; bật "Ẩn số dư" thì che cả sheet.
- [ ] "Xem lịch sử và các mốc": đổi chip 6/12/24 tháng đổi biểu đồ và danh sách; tháng hiện tại ghi "đến hôm nay".
- [ ] Dòng Tiền mở Tài khoản; dòng tài sản/nợ mở chi tiết; nút + thêm tài sản/khoản nợ.

## Hiệu năng và độ bền
- [ ] Dữ liệu lớn (ví dụ 10.000 giao dịch): mở Hoạt động, Báo cáo, "Tải thêm" còn mượt.
- [ ] Tắt mạng/chế độ máy bay: ứng dụng vẫn dùng bình thường (trừ gửi mã).
- [ ] Xoay màn hình khóa dọc; chạy nền rồi quay lại; hết bộ nhớ không mất dữ liệu đã lưu.

## Trợ năng
- [ ] VoiceOver/TalkBack đọc đúng nhãn nút, trường, số tiền; vùng chạm >= 44pt; độ tương phản đủ ở cả sáng/tối.

## Tài sản và Khoản nợ (D-81)
- [ ] Tài sản ròng → bấm dòng Tài sản / Khoản nợ mở danh sách; trống thì hiện nút Thêm.
- [ ] Thêm tài sản và khoản nợ: chip loại có biểu tượng; lưu xong quay lại danh sách.
- [ ] Chi tiết: "Cập nhật giá trị" / "Ghi nhận trả nợ" mở form; Sửa đổi tên, loại, ngày/lãi suất/hạn.
- [ ] Hộp xác nhận Lưu trữ/Khôi phục và hoàn tác lịch sử (Alert) hoạt động trên thiết bị.

## Gia đình (D-82)
- [ ] Chưa có nhóm: màn giới thiệu, Tạo nhóm; "Tôi đã nhận lời mời" mở danh sách lời mời.
- [ ] Mời bằng email, thu hồi; đăng nhập email được mời → Chấp nhận / Từ chối; lời mời hết hạn hiện thông báo.
- [ ] Chủ nhóm: đổi vai trò, gỡ thành viên (hộp xác nhận), Chuyển quyền, Giải tán, Rời nhóm → hộp "Chọn chủ nhóm mới".
- [ ] Xóa tài khoản khi là Chủ nhóm: banner, nút xóa bị khóa.
- [ ] Hộp xác nhận chia sẻ tài khoản (Alert) hoạt động trên thiết bị.

## Gia đình mở rộng (D-83)
- [ ] Chia sẻ tài khoản qua bảng chọn; dừng chia sẻ ở Quyền riêng tư; thành viên thấy số dư ở Tài khoản chung.
- [ ] Chủ nhóm tắt "Xem tài khoản chung" của một thành viên → thành viên đó không còn thấy tài khoản chung.
- [ ] Gửi lại lời mời hết hạn; nhập mã lời mời ở màn Lời mời.
- [ ] Chip chế độ trên Tổng quan: chuyển Cá nhân/Gia đình, dashboard gia đình đúng số.
- [ ] Ngân sách gia đình (chỉ Chủ nhóm sửa), mục tiêu chung: tạo, đóng góp, hủy đóng góp.
- [ ] Thành viên (không phải Chỉ xem) thêm giao dịch vào tài khoản chung của người khác: Hoạt động hiện đúng người ghi; Chỉ xem không thấy nút Thêm giao dịch.
- [ ] Xóa giao dịch ở Hoạt động: chỉ hiện thùng rác khi được quyền, có hộp xác nhận.
- [ ] Tài khoản chung bằng USD thiếu tỷ giá: dashboard/ngân sách hiện ghi chú, không cộng nhầm.
- [ ] Ngân sách gia đình theo danh mục: tổng danh mục vượt hạn mức tổng bị chặn; nhãn Sắp vượt/Vượt hạn mức.
- [ ] Sửa và xóa mục tiêu chung (chỉ Chủ nhóm).
- [ ] Bị gỡ khỏi nhóm / nhóm giải tán: hiện thông báo một lần, "Về chế độ cá nhân".
- [ ] Chọn tiền tệ: gõ "eur" hoặc "yen" lọc đúng, gõ sai hiện "Không có tiền tệ nào khớp"; tiền tệ gốc đứng đầu.
- [ ] Tỷ giá: nhãn Mới/Cũ N ngày/Nhập tay/Chưa có đúng; nhập lệch quá ngưỡng thì hỏi lại.
- [ ] Giao dịch định kỳ: tab Đang chạy/Tạm dừng/Đã kết thúc, thẻ tổng tháng, mở lịch sắp đến hạn, chọn ngày lọc danh sách.
- [ ] Dự báo: biểu đồ đường có mốc Hôm nay, đổi giả định rồi Áp dụng, bấm tuần xem khoản đã biết, đọc bằng trình đọc màn hình (nhãn tóm tắt biểu đồ).

- [ ] Cảnh báo số dư âm: bấm banner mở màn riêng, "Chuyển tiền vào…" mở chuyển khoản có sẵn tài khoản nhận.
- [ ] Tổng quy đổi: tài khoản ngoại tệ thiếu tỷ giá bị loại khỏi tổng và có nút "Nhập tỷ giá".
- [ ] Định kỳ: tạo quy tắc bằng các dòng chọn, đổi "Lặp lại" (Tháng, ngày 31), xác nhận lần đến hạn ở bảng đáy và xem "Số dư sau khi ghi".
- [ ] Định kỳ lỗi: thiếu số dư và tài khoản đã lưu trữ hiện đúng hành động; Tạm dừng/Kết thúc hẳn ở chi tiết.
- [ ] Thêm giao dịch với Lặp lại = Hằng tháng: giao dịch ghi ngay, quy tắc bắt đầu tháng sau; giao dịch sinh từ quy tắc có nhãn Từ định kỳ.

## D-89
- Tài sản ròng: đường có vùng tô; chip "Tất cả" đổi phạm vi.
- Mục tiêu: các tab trạng thái; chi tiết hiện cột mốc và dự phóng.
- Hoạt động: chạm một giao dịch mở Chi tiết; chip tháng; từ chi tiết tài khoản mở sẵn lọc.
- Cài đặt → Bảo mật, Đổi mật khẩu.
- Nợ: Lịch trả nợ, Phương án tất toán (nhập số trả thêm); Tài sản: Lịch sử định giá; menu ⋮ (Sửa, Lưu trữ).
- Khôi phục dữ liệu, Gói dịch vụ, các màn báo cáo con: nút quay lại ở đầu trang.
- D-90: Sửa khoản nợ nhập "Phí tất toán sớm"; màn Tất toán nhập số trả thêm → thấy dòng phí; "Dùng phương án này" → chi tiết nợ hiện "Kế hoạch"; "Bỏ phương án" xóa kế hoạch.
- D-91: Lịch trả nợ → "Tạo nhắc trả nợ định kỳ" (điền sẵn) → lưu; đến hạn xác nhận ở Định kỳ/Trang chủ: thấy dòng tách gốc/lãi, dư nợ giảm, có thêm khoản chi lãi; nút nhắc đổi thành thông báo đã có.
