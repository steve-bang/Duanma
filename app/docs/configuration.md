# Cấu hình và cờ tính năng

Nguồn: `config/src/index.ts` (`defaultConfig`). Ghi đè một phần bằng `resolveConfig(overrides)` (ở `AppRuntime`); sau này nạp từ remote config. Nguyên tắc: đổi giá trị ở đây, không sửa logic.

## Tiền tệ và giới hạn
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `baseCurrency` | `VND` | Tiền tệ gốc |
| `currencies` | VND(0), USD(2), EUR(2) | Tiền tệ hỗ trợ: mã, số chữ số thập phân, ký hiệu |
| `maxAmountMinor` | 999.999.999.999.999 | Giới hạn số tiền một giao dịch/số dư |
| `fxStaleAfterDays` | 7 | Tỷ giá cũ hơn số ngày này bị coi là lỗi thời |
| `fxSuspiciousChangePct` | 30 | Tỷ giá mới lệch quá số % này so với tỷ giá hiện tại thì hỏi lại trước khi lưu |

## Ngân sách, mục tiêu, dự báo
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `budgetWarnThresholds` | 0,8 và 1 | Ngưỡng cảnh báo ngân sách |
| `goalMilestonesPct` | 25/50/75/100 | Mốc phần trăm mặc định của mục tiêu |
| `goalRateMonths` | 3 | Số tháng ước tính tốc độ đóng góp |
| `forecastHorizonDays` | 30/60/90 | Tầm nhìn dự báo; phần tử đầu là mặc định |
| `forecastMinHistoryDays` | 30 | Số ngày dữ liệu tối thiểu để dự báo từ chi tiêu trung bình |
| `forecastHistoryWindowDays` | 90 | Cửa sổ tính chi tiêu trung bình |
| `recurring.homeUpcomingMax` | 3 | Số khoản định kỳ sắp đến hạn hiện ở Tổng quan |
| `recurring.defaultMode` | ask | Cách ghi mặc định của quy tắc mới: ask (hỏi trước) hoặc auto (tự ghi) |
| `recurring.suggestions` | tiền nhà, lương, internet, đăng ký | Gợi ý nhanh khi chưa có quy tắc định kỳ (nhãn i18n `recurring.suggest.<mã>`) |
| `forecastChartHistoryDays` | 30 | Số ngày số dư thực tế vẽ trước hôm nay trên biểu đồ Dự báo |
| `currencies[].name` | — | Tên tiếng Việt của tiền tệ, hiện trong danh sách chọn và ô tìm |
| `netWorthHistoryMonths` | 6 | Số tháng lịch sử Tài sản ròng |
| `assetTypes`, `liabilityTypes` | xem mã | Loại hợp lệ; nhãn ở i18n `asset.type.*`, `liability.type.*` |
| `defaultScheduleMonths` | 12 | Số kỳ mặc định của lịch trả nợ |

## Hiển thị
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `activityPageSize` | 50 | Số giao dịch mỗi lần ở Giao dịch trước khi "Tải thêm" |
| `ui.fontWaitMs` | 2500 | Thời gian tối đa chờ font Inter rồi dùng font hệ thống |
| `timezone` | `Asia/Ho_Chi_Minh` | Múi giờ IANA quyết định "hôm nay" và ranh giới ngày/tháng (không theo múi giờ của máy) |
| `recurring.autoCatchUpMax` | 31 | Số lần bị lỡ gần nhất được tự ghi khi mở lại app; lần cũ hơn chờ xác nhận |
| `security.autoLockSeconds` | 60 | Số giây ở nền trước khi khóa lại app (0 = khóa ngay); chỉ khi đã bật khóa sinh trắc |
| `nameMaxLength` | 40 | Độ dài tối đa của tên tài khoản và danh mục |
| `restoreMaxChars` | 20000000 | Cỡ tối đa (ký tự) của tệp sao lưu khi khôi phục; lớn hơn bị từ chối |
| `legal.termsUrl` / `legal.privacyUrl` | `null` | Đường dẫn Điều khoản và Chính sách quyền riêng tư (**[CẦN ĐIỀN]**); `null` = chưa là liên kết |
| `legal.termsVersion` | `1` | Phiên bản điều khoản ghi cùng thời điểm người dùng đồng ý khi đăng ký |
| `categoryStyle` | 27 biểu tượng, 8 màu, dự phòng `tag`, kiểu theo mã mặc định | Biểu tượng/màu được chọn cho danh mục (khóa biểu tượng ánh xạ ở giao diện); mã mặc định thiếu kiểu thì dùng dự phòng |
| `home.recentCount` | 5 | Số giao dịch gần đây hiển thị ở Tổng quan |
| `netWorthHistoryRanges` | [6, 12, 24] | Các lựa chọn số tháng ở màn Lịch sử tài sản ròng (mặc định mở bằng `netWorthHistoryMonths`) |
| `wealthTypeStyle.asset` / `.liability` | theo loại | Biểu tượng + màu cho từng mã loại tài sản/khoản nợ (khóa = mã trong `assetTypes`/`liabilityTypes`); loại mới chưa khai báo dùng biểu tượng dự phòng của `categoryStyle` |
| `budgetMonths.back` / `.ahead` | 12 / 3 | Số tháng quá khứ / tương lai trong sheet chọn tháng của Ngân sách |
| `txn.amountSuffixes` | `k`=1.000, `tr`=1.000.000, `tỷ`/`ty`=1.000.000.000 | Hậu tố khi nhập số tiền ("50k", "1,5tr") |
| `txn.transferFeeCategoryCode` | `bank_fee` | Danh mục phí chuyển tiền mặc định (nhãn `category.default.<mã>`, tự tạo nếu chưa có) |
| `txn.addAfterSave` | `stay` | `stay`: ở lại màn nhập để ghi liên tiếp; `activity`: chuyển sang danh sách |
| `txn.undoStackMax` | 5 | Số giao dịch vừa xóa có thể hoàn tác liên tiếp |

## Xác thực và mật khẩu
| Khóa | Mặc định | Ý nghĩa |
|---|---|---|
| `passwordMinLength` | 8 | Độ dài tối thiểu (kèm chữ và số) |
| `passwordHashIterations` | 100.000 trên thiết bị | Số vòng PBKDF2 |
| `passwordHistoryCount` | 3 | Số mật khẩu gần nhất không được dùng lại |
| `login.maxFailedAttempts` / `login.lockMinutes` | 5 / 15 | Khóa tạm khi đăng nhập sai |
| `passwordReset.ttlMinutes` | 10 | Hiệu lực mã |
| `passwordReset.maxAttempts` | 5 | Số lần nhập mã sai tối đa |
| `passwordReset.codeLength` | 6 | Độ dài mã |
| `passwordReset.resendSeconds` | 60 | Giây chờ gửi lại |
| `passwordReset.delivery.mode` | `local` | `local` (hiện mã trên máy, chỉ dev) / `http` / `off` |
| `passwordReset.delivery.url` | null | URL dịch vụ gửi mã (https) |
| `passwordReset.delivery.timeoutMs` | 8000 | Thời gian chờ gọi dịch vụ |

`delivery` được chọn tự động theo môi trường build (xem dưới).

## Onboarding và danh mục mặc định
| Khóa | Ý nghĩa |
|---|---|
| `onboarding.budgetSuggestionsMinor` | Các mức ngân sách tháng gợi ý (5/10/15 triệu) |
| `onboarding.dailyRoundMinor` | Đơn vị làm tròn xuống của "mỗi ngày chi khoảng…" |
| `defaultCategories.expense/income` | Mã danh mục mặc định (tên ở i18n `category.default.<mã>`) |
| `defaultCategories.preselected` | Mã chọn sẵn ở ONB-03 |
| `defaultCategories.required` | Mã luôn có ("Khác") |

## Gói và quyền
| Khóa | Ý nghĩa |
|---|---|
| `plans.free/premium.maxRecurringRules` | 5 / 50 quy tắc định kỳ |
| `plans.*.maxFamilyMembers` | 3 / 6 thành viên |
| `plans.*.maxExportsPerMonth` | 3 / không giới hạn lần xuất báo cáo mỗi tháng |
| `inviteTtlDays` | Hiệu lực lời mời gia đình (7 ngày) |
| `inviteCodeLength` | Số ký tự mã lời mời gia đình (8) |
| `rolePermissions` | Quyền theo vai trò owner/member/viewer |

## Cờ tính năng (`featureFlags`)
| Cờ | Mặc định | Ý nghĩa |
|---|---|---|
| `premiumMock` | true | Coi như Premium (chưa nối thanh toán thật); tắt khi có thanh toán |
| `biometricLogin` | true | Cho bật mở khóa bằng sinh trắc |
| `privacyMask` | true | Che nội dung khi app rời tiền cảnh |
| `reportExport` | true | Bật màn xuất báo cáo |

## Biến môi trường lúc build (Expo)
| Biến | Tác dụng |
|---|---|
| `EXPO_PUBLIC_RESET_DELIVERY_URL` | URL https dịch vụ gửi mã → chế độ `http` |
| `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE=1` | Cho phép hiện mã trên máy ở build không phải dev (bản thử nội bộ). **Không đặt ở production** |

Quy tắc chọn: có URL hợp lệ → `http`; không URL và (bản dev hoặc cho phép local) → `local`; còn lại → `off`.

## Trước khi phát hành, kiểm tra
`premiumMock` (đặt false khi có thanh toán), `passwordReset.delivery` (production phải là `http`), `passwordHashIterations`.
| `netWorthHistoryAllMax` | 60 | Số tháng tối đa khi chọn "Tất cả" ở lịch sử tài sản ròng |
