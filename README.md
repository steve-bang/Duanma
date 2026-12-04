# PFM Mobile – bộ màn hình thiết kế (MVP + Giai đoạn 2)

Canvas thiết kế app quản lý tài chính cá nhân (VND, iOS/Android), sinh bằng Python.

## Cấu trúc
- `lib.py`, `lib2.py`, `lib3.py`: thư viện dựng màn hình và board.
- `c01.py` … `c22.py`: mỗi canvas một script (c01–c16 MVP, c17–c22 Giai đoạn 2). Kết quả ghi ra `outNN/`.
- `br/`: `brmap.py` (ánh xạ Screen ID → mã BR), `tag.py` (chèn dòng "BR:").
- `tools/addc.py`: gộp `outNN/` vào `merged/` và tạo bản Dark.
- `tools/look.py`: chụp board bằng emulator để kiểm tra; `rebuild21.sh`, `rebuild22.sh`: dựng lại một canvas.
- `ds/tokens.json`: design token. Đổi đường dẫn bằng biến môi trường `PFM_TOKENS`.
- `merged/`: canvas gộp đã publish (164 board + `canvas.json`).

## Quy ước mã màn
Biến thể trạng thái dùng hậu tố b, c, d, e; biến thể do Giai đoạn 2 thêm dùng p, q, r (ví dụ TXN-02p).

## Dựng lại
`python3 cNN.py` → `python3 br/tag.py` → `python3 tools/addc.py <số> outNN`.
Các script trong `tools/` có thể còn đường dẫn tuyệt đối của môi trường gốc; kiểm tra trước khi chạy.
