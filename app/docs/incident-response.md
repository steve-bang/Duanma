# Quy trình xử lý sự cố

Dành cho sự cố bảo mật, lộ dữ liệu, lỗi làm hỏng/mất dữ liệu người dùng, hoặc dịch vụ OTP gặp sự cố. Điền người phụ trách trước khi phát hành.

## Vai trò
| Vai trò | Người | Liên hệ |
|---|---|---|
| Điều phối sự cố | **[CẦN ĐIỀN]** | **[CẦN ĐIỀN]** |
| Kỹ thuật | **[CẦN ĐIỀN]** | |
| Truyền thông/hỗ trợ | **[CẦN ĐIỀN]** | |
| Pháp lý | **[CẦN ĐIỀN]** | |

## Mức độ
| Mức | Ví dụ | Mục tiêu phản hồi (**[CẦN CHỐT]**) |
|---|---|---|
| S1 — nghiêm trọng | Lộ/mất dữ liệu nhiều người; lỗ hổng cho đặt lại mật khẩu hàng loạt; migration làm hỏng dữ liệu | Ngay lập tức |
| S2 — cao | Lỗi tính sai số dư/báo cáo; không đăng nhập được diện rộng; dịch vụ OTP lạm dụng gửi thư | Trong ngày |
| S3 — trung bình | Lỗi một tính năng, có cách tránh | 3 ngày làm việc |
| S4 — thấp | Lỗi giao diện nhỏ | Theo backlog |

## Các bước
1. **Phát hiện và ghi nhận:** thời điểm, nguồn tin (người dùng, đánh giá cửa hàng, giám sát), phiên bản ảnh hưởng. Mở hồ sơ sự cố (một file/issue riêng, giới hạn người xem).
2. **Phân loại mức độ** và chỉ định điều phối.
3. **Khoanh vùng:**
   - Dịch vụ OTP bị lạm dụng → tắt/đổi endpoint, thêm giới hạn tần suất. Lưu ý biến `EXPO_PUBLIC_*` nhúng lúc build: nếu cần tắt ngay mà chưa có remote config, tắt ở **phía dịch vụ** (từ chối yêu cầu), rồi phát bản build mới.
   - Lỗi tính năng → tắt bằng cờ `featureFlags` nếu đã có cơ chế nạp nóng; nếu chưa, dừng staged rollout và chuẩn bị bản vá.
   - Lỗi migration → **dừng phát hành ngay**; không có đường quay lui CSDL (xem [release-runbook.md](release-runbook.md) mục 5).
4. **Bảo toàn bằng chứng:** giữ nhật ký dịch vụ, phiên bản, bước tái hiện; không ghi mã OTP hay dữ liệu cá nhân vào hồ sơ.
5. **Khắc phục:** sửa, thêm test hồi quy, `npm run check` xanh, thử máy thật mục liên quan, phát hành theo giai đoạn.
6. **Thông báo:**
   - Người dùng: nội dung rõ ràng, nêu chuyện gì xảy ra, dữ liệu nào bị ảnh hưởng, việc họ nên làm (đổi mật khẩu, xuất sao lưu…), kênh hỗ trợ.
   - Cơ quan có thẩm quyền: nếu sự cố lộ dữ liệu cá nhân, **luật sư xác nhận nghĩa vụ và thời hạn báo cáo** theo pháp luật bảo vệ dữ liệu cá nhân hiện hành (xem [data-policy.md](data-policy.md) P3).
   - Cửa hàng ứng dụng khi cần.
7. **Rà soát sau sự cố** trong 5 ngày làm việc: nguyên nhân gốc, vì sao không bắt được, hành động ngăn tái diễn; cập nhật [security.md](security.md), [conventions.md](conventions.md), checklist kiểm thử.

## Tình huống đặc thù của ứng dụng local
- **Người dùng mất dữ liệu (đổi máy, gỡ app):** chúng ta không giữ bản sao. Hướng dẫn khôi phục từ tệp xuất; nếu không có tệp, không khôi phục được. Ghi nhận để ưu tiên nhắc sao lưu/đồng bộ trong [roadmap.md](roadmap.md).
- **Khôi phục từ tệp báo lỗi:** xem mẫu trả lời ở [support-playbook.md](support-playbook.md); yêu cầu người dùng gửi tệp chỉ khi họ đồng ý và biết tệp chứa dữ liệu tài chính.

## Mẫu thông báo cho người dùng (cần duyệt)
> Chúng tôi phát hiện **[mô tả ngắn]** vào **[thời điểm]**. Ảnh hưởng: **[ai/dữ liệu gì]**. Chúng tôi đã **[hành động]**. Bạn nên **[việc cần làm]**. Liên hệ: **[kênh]**.
