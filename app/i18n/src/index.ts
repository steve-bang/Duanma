/**
 * Mục đích: kho chuỗi hiển thị (i18n). Mọi chữ trong UI lấy từ đây.
 * Quy tắc: chữ mới hoặc đổi chữ phải được chủ sản phẩm duyệt; bản AI viết gắn `pending: true` (chờ duyệt).
 * Phụ thuộc: không.
 */
export type Locale = 'vi';
export interface Entry {
  text: string;
  /** true = bản dịch do AI viết, chờ duyệt. */
  pending: boolean;
}

const vi = {
  'error.amount_zero': { text: 'Số tiền phải lớn hơn 0', pending: true },
  'error.amount_negative': { text: 'Số tiền không được âm', pending: true },
  'error.amount_too_large': { text: 'Số tiền vượt giới hạn cho phép', pending: true },
  'error.account_archived': {
    text: 'Tài khoản đã lưu trữ, không thể ghi giao dịch mới',
    pending: true,
  },
  'error.currency_mismatch': { text: 'Hai tài khoản phải cùng loại tiền tệ', pending: true },
  'error.category_missing': { text: 'Vui lòng chọn danh mục', pending: true },
  'error.account_missing': { text: 'Không tìm thấy tài khoản', pending: true },
  'error.category_mismatch': { text: 'Danh mục không phù hợp với loại giao dịch', pending: true },
  'error.transfer_same_account': { text: 'Tài khoản nguồn và đích phải khác nhau', pending: true },
  'error.insufficient_balance': { text: 'Số dư không đủ', pending: true },
  'error.future_date': { text: 'Chưa ghi giao dịch có ngày trong tương lai', pending: true },
  'error.refund_exceeds': { text: 'Tổng hoàn vượt số có thể hoàn', pending: true },
  'error.version_conflict': {
    text: 'Dữ liệu đã được thay đổi ở nơi khác, hãy tải lại',
    pending: true,
  },
  'error.permission_denied': { text: 'Bạn không có quyền thực hiện thao tác này', pending: true },
  'app.name': { text: 'PFM', pending: true },
  'tab.home': { text: 'Trang chủ', pending: true },
  'tab.activity': { text: 'Hoạt động', pending: true },
  'tab.add': { text: 'Thêm', pending: true },
  'tab.reports': { text: 'Báo cáo', pending: true },
  'tab.profile': { text: 'Cá nhân', pending: true },
  'common.save': { text: 'Lưu', pending: true },
  'common.cancel': { text: 'Hủy', pending: true },
  'common.retry': { text: 'Thử lại', pending: true },
  'common.loading': { text: 'Đang tải…', pending: true },
  'common.back': { text: 'Quay lại', pending: true },
  'common.delete': { text: 'Xóa', pending: true },
  'common.undo': { text: 'Hoàn tác', pending: true },
  'common.archive': { text: 'Lưu trữ', pending: true },
  'common.restore': { text: 'Khôi phục', pending: true },
  'common.continue': { text: 'Tiếp tục', pending: true },
  'common.optional': { text: 'Không bắt buộc', pending: true },
  'common.total': { text: 'Tổng', pending: true },
  'state.offline.title': { text: 'Không có kết nối', pending: true },
  'state.offline.body': {
    text: 'Hiển thị dữ liệu tải gần nhất. Thay đổi chưa được lưu.',
    pending: true,
  },
  'state.error.title': { text: 'Có lỗi xảy ra', pending: true },
  'state.error.body': { text: 'Không tải được dữ liệu. Hãy thử lại.', pending: true },
  'state.forbidden.title': { text: 'Bạn không có quyền', pending: true },
  'state.forbidden.body': { text: 'Bạn không thể xem hoặc thay đổi nội dung này.', pending: true },
  'auth.login.title': { text: 'Đăng nhập', pending: true },
  'auth.login.cta': { text: 'Đăng nhập', pending: true },
  'auth.register.title': { text: 'Tạo tài khoản', pending: true },
  'auth.register.cta': { text: 'Đăng ký', pending: true },
  'auth.email': { text: 'Email', pending: true },
  'auth.password': { text: 'Mật khẩu', pending: true },
  'auth.password.help': { text: 'Dùng ít nhất 8 ký tự, gồm chữ và số.', pending: true },
  'auth.to_register': { text: 'Chưa có tài khoản? Đăng ký', pending: true },
  'auth.to_login': { text: 'Đã có tài khoản? Đăng nhập', pending: true },
  'auth.biometric': { text: 'Mở khóa bằng Face ID hoặc vân tay', pending: true },
  'auth.biometric.reason': { text: 'Xác thực để mở ứng dụng', pending: true },
  'auth.logout': { text: 'Đăng xuất', pending: true },
  'auth.error.invalid': { text: 'Email hoặc mật khẩu không đúng', pending: true },
  'auth.error.weak': { text: 'Mật khẩu chưa đủ mạnh', pending: true },
  'auth.error.email': { text: 'Email không hợp lệ', pending: true },
  'auth.error.taken': { text: 'Email này đã được đăng ký', pending: true },
  'home.total_balance': { text: 'Tổng số dư', pending: true },
  'home.this_month': { text: 'Tháng này', pending: true },
  'home.income': { text: 'Thu nhập', pending: true },
  'home.expense': { text: 'Chi tiêu', pending: true },
  'home.net': { text: 'Dòng tiền ròng', pending: true },
  'home.accounts': { text: 'Tài khoản', pending: true },
  'home.empty.title': { text: 'Chưa có tài khoản', pending: true },
  'home.empty.body': { text: 'Thêm tài khoản đầu tiên để bắt đầu theo dõi.', pending: true },
  'home.hide_balance': { text: 'Ẩn số dư', pending: true },
  'home.show_balance': { text: 'Hiện số dư', pending: true },
  'home.fx_note': { text: 'Chưa gồm số dư ngoại tệ thiếu tỷ giá', pending: true },
  'account.new': { text: 'Thêm tài khoản', pending: true },
  'account.name': { text: 'Tên tài khoản', pending: true },
  'account.error.name': { text: 'Vui lòng nhập tên tài khoản', pending: true },
  'account.kind': { text: 'Loại', pending: true },
  'account.kind.cash': { text: 'Tiền mặt', pending: true },
  'account.kind.bank': { text: 'Ngân hàng', pending: true },
  'account.kind.ewallet': { text: 'Ví điện tử', pending: true },
  'account.opening': { text: 'Số dư ban đầu', pending: true },
  'account.allow_negative': { text: 'Cho phép số dư âm', pending: true },
  'account.archived': { text: 'Đã lưu trữ', pending: true },
  'account.list': { text: 'Tài khoản', pending: true },
  'txn.add': { text: 'Thêm giao dịch', pending: true },
  'txn.type.expense': { text: 'Chi tiêu', pending: true },
  'txn.type.income': { text: 'Thu nhập', pending: true },
  'txn.type.transfer': { text: 'Chuyển khoản', pending: true },
  'txn.type.refund': { text: 'Hoàn tiền', pending: true },
  'txn.type.adjustment': { text: 'Điều chỉnh số dư', pending: true },
  'txn.type.debt_repayment': { text: 'Trả nợ (gốc)', pending: true },
  'error.date_invalid': { text: 'Ngày không hợp lệ (dùng DD/MM/YYYY)', pending: true },
  'txn.date.help': { text: 'Định dạng DD/MM/YYYY', pending: true },
  'txn.edit': { text: 'Sửa giao dịch', pending: true },
  'txn.edit.saved': { text: 'Đã cập nhật giao dịch', pending: true },
  'txn.not_editable': {
    text: 'Loại giao dịch này chưa sửa trực tiếp được; bạn có thể xóa rồi ghi lại.',
    pending: true,
  },
  'txn.edit.account_fixed': {
    text: 'Tài khoản và loại giao dịch không đổi được khi sửa.',
    pending: true,
  },
  'reports.prev_month': { text: 'Tháng trước', pending: true },
  'reports.next_month': { text: 'Tháng sau', pending: true },
  'reports.vs_prev': { text: 'So với tháng trước', pending: true },
  'reports.no_prev': { text: 'Tháng trước chưa có dữ liệu để so sánh', pending: true },
  'account.currency': { text: 'Tiền tệ', pending: true },
  'rates.title': { text: 'Tỷ giá', pending: true },
  'rates.help': {
    text: 'Nhập số tiền tệ gốc tương ứng 1 đơn vị ngoại tệ. Tỷ giá nhập tay giữ nguyên đến khi bạn đổi.',
    pending: true,
  },
  'rates.current': { text: 'Hiện tại', pending: true },
  'rates.none': {
    text: 'Chưa có tỷ giá — số liệu ngoại tệ chưa được cộng vào tổng',
    pending: true,
  },
  'rates.saved': { text: 'Đã lưu tỷ giá', pending: true },
  'rates.empty': { text: 'Chưa có ngoại tệ nào để nhập tỷ giá', pending: true },
  'error.rate_invalid': { text: 'Tỷ giá phải là số lớn hơn 0', pending: true },
  'profile.rates': { text: 'Tỷ giá', pending: true },
  'txn.amount': { text: 'Số tiền', pending: true },
  'txn.account': { text: 'Tài khoản', pending: true },
  'txn.from': { text: 'Từ tài khoản', pending: true },
  'txn.to': { text: 'Đến tài khoản', pending: true },
  'txn.category': { text: 'Danh mục', pending: true },
  'txn.date': { text: 'Ngày', pending: true },
  'txn.note': { text: 'Ghi chú', pending: true },
  'txn.fee': { text: 'Phí chuyển tiền', pending: true },
  'txn.saved': { text: 'Đã lưu giao dịch', pending: true },
  'txn.deleted': { text: 'Đã xóa giao dịch', pending: true },
  'txn.pick_account': { text: 'Chọn tài khoản', pending: true },
  'txn.pick_category': { text: 'Chọn danh mục', pending: true },
  'txn.no_category': { text: 'Chưa có danh mục. Tạo danh mục để ghi thu chi.', pending: true },
  'txn.new_category': { text: 'Danh mục mới', pending: true },
  'activity.title': { text: 'Hoạt động', pending: true },
  'activity.empty.title': { text: 'Chưa có giao dịch', pending: true },
  'activity.empty.body': { text: 'Giao dịch bạn ghi sẽ hiển thị ở đây.', pending: true },
  'activity.delete_confirm': { text: 'Xóa giao dịch này?', pending: true },
  'activity.load_more': { text: 'Tải thêm', pending: true },
  'reports.title': { text: 'Báo cáo', pending: true },
  'reports.by_category': { text: 'Chi tiêu theo danh mục', pending: true },
  'reports.empty.title': { text: 'Chưa có dữ liệu', pending: true },
  'reports.empty.body': { text: 'Ghi giao dịch để xem báo cáo.', pending: true },
  'reports.month': { text: 'Tháng', pending: true },
  'profile.title': { text: 'Cá nhân', pending: true },
  'profile.accounts': { text: 'Quản lý tài khoản', pending: true },
  'profile.security': { text: 'Bảo mật', pending: true },
  'category.new': { text: 'Tạo danh mục', pending: true },
  'category.name': { text: 'Tên danh mục', pending: true },
  'category.type': { text: 'Loại', pending: true },
} as const satisfies Record<string, Entry>;

export type MessageKey = keyof typeof vi;
const catalogs: Record<Locale, Record<MessageKey, Entry>> = { vi };

/** Lấy chuỗi theo khóa; khóa thiếu trả về chính khóa để dễ phát hiện. */
export function t(key: MessageKey, locale: Locale = 'vi'): string {
  return catalogs[locale][key]?.text ?? key;
}

/** Liệt kê các khóa còn chờ duyệt (phục vụ kiểm tra trước khi phát hành). */
export function pendingKeys(locale: Locale = 'vi'): MessageKey[] {
  return (Object.keys(catalogs[locale]) as MessageKey[]).filter((k) => catalogs[locale][k].pending);
}

/** Kiểm tra khóa chuỗi có tồn tại (dùng để ánh xạ mã lỗi động). */
export function hasKey(key: string): key is MessageKey {
  return key in vi;
}
