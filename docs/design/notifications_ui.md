# SnapVocab Admin — Đặc tả Thiết kế Màn Thông báo (Notifications UI)

> **Mã tài liệu:** `SPEC-UI-ADMIN-NOTIF-01`
> **Trạng thái:** **ACTIVE — ĐÃ TRIỂN KHAI VÀ XÁC MINH (2026-11-27)**
> **Phạm vi:** Phân hệ Thông báo thuộc nhóm LiveOps trong `snapAdmin`.
> **Tài liệu tham chiếu:**
> - [snapAdmin/docs/design/design.md](./design.md) (Quy chuẩn thiết kế snapAdmin)
> - [docs/decisions/admin_notification.md](../../docs/decisions/admin_notification.md) (Quyết định nghiệp vụ ADR)

---

## 1. Vị trí & Cấu trúc Thông tin (Information Architecture)

### 1.1 Vị trí trong Hệ thống Điều hướng
Màn hình Thông báo nằm trong nhóm chức năng **LiveOps** của Sidebar (độ rộng 240px cố định):
- Bảng xếp hạng (`/leaderboard`)
- Cửa hàng (`/shop`)
- Nhiệm vụ (`/missions`)
- Huy hiệu (`/badges`)
- Kinh tế Coin (`/economy`)
- **Thông báo (`/notifications`)** — *Vị trí mới*
- Nhật ký hoạt động (`/activity-log`)

### 1.2 Phân cấp Thị giác & Bố cục Trang
1. **Tiêu đề trang (PageHeader):** "Thông báo hệ thống", hỗ trợ nút bấm làm mới dữ liệu và nút chính "+ Soạn thông báo" (`bg-primary-solid text-white`).
2. **Dải chỉ số vận hành (SummaryStrip):** Bố cục dạng dải phân cách hairline chia cột, tích hợp bộ lọc trạng thái:
   - *Tổng thông báo:* Số lượng tất cả thông báo hệ thống (nhấn để lọc `ALL`).
   - *Đang hoạt động:* Số lượng thông báo đang hiện trong hộp thư người học (nhấn để lọc `SENT`).
   - *Đã thu hồi:* Số lượng thông báo đã bị gỡ bỏ (nhấn để lọc `REVOKED`).
   - *Lượt tiếp nhận:* Tổng số lượt phân phối tới hộp thư người học.
   - *Tỷ lệ đã đọc:* Tỷ lệ % người học đã mở đọc thông báo.
3. **Thanh công cụ (Toolbar):**
   - Ô tìm kiếm text nhanh (tiêu đề, nội dung).
   - Nhóm nút lọc nhanh (Tất cả, Đang hoạt động, Đã thu hồi).
   - Huy hiệu đếm quy mô người học kích hoạt (`X người học nhận tin`).
4. **Bảng dữ liệu (Data Table):**
   - Cột: Tiêu đề & nội dung tóm tắt, Loại thông báo, Trạng thái (Đang hoạt động / Đã thu hồi), Tuyến điều hướng, Thống kê tiếp nhận & tỷ lệ đọc, Thời gian tạo, Thao tác.
   - Thao tác: Nút "Xem chi tiết" mở Drawer bên phải; nút "Thu hồi" mở Modal xác nhận nếu chưa thu hồi.
5. **Phân trang (Pagination):** Hiển thị rõ số bản ghi hiện tại và điều hướng trang trước/sau.

---

## 2. Các Thành phần Tương tác Chính

### 2.1 Drawer Soạn Thông báo (ComposeNotificationDrawer)
Drawer trượt từ cạnh phải (kích thước `max-w-4xl`), chia thành 2 cột:
1. **Cột biểu mẫu (Trái):**
   - **Tiêu đề:** Tối đa 100 ký tự, có bộ đếm ký tự thời gian thực.
   - **Nội dung:** Tối đa 500 ký tự, bộ đếm ký tự hiển thị trực quan.
   - **Tuyến điều hướng (Route):** Dropdown chọn từ danh sách được whitelist (`/home`, `/study`, `/dictionary`, `/missions`, `/leaderboard`, `/shop`, `/settings`).
   - **Khóa chống trùng (dedupeKey):** Hỗ trợ nhập tay với định dạng `^[a-z0-9-]{3,100}$` hoặc nhấn nút "Tạo tự động" sinh chuỗi an toàn.
   - **Cảnh báo phạm vi:** Hiển thị rõ số lượng người học sẽ nhận tin ngay lập tức.
2. **Cột Mô phỏng Mobile Trực tiếp (Live Mobile Simulator - Phải):**
   - Khung hình mô phỏng điện thoại di động chuẩn giao diện hộp thư SnapVocab Mobile (`MH-PROFILE-04`).
   - Cập nhật thời gian thực khi Admin gõ từng ký tự vào form.
   - Hiển thị chính xác icon chuông, tiêu đề in đậm, nội dung co giãn và nhãn "Hôm nay".
   - Giúp Admin phòng ngừa tuyệt đối lỗi văn bản bị tràn dòng, cắt cụt hoặc sai ngữ cảnh trước khi nhấn Gửi.

### 2.2 Drawer Chi tiết (NotificationDetailDrawer)
- Kích thước `max-w-lg`.
- Hiển thị đầy đủ metadata: Mã ID, Trạng thái, dedupeKey, Tuyến điều hướng, Thời gian phát hành.
- Thẻ đo lường: Số người nhận, số lượt đã đọc, số lượt chưa đọc, thanh tiến trình tỷ lệ đọc trực quan.
- Khối thông tin thu hồi: Nếu thông báo đã thu hồi, hiển thị rõ người thực hiện, thời gian thu hồi và lý do thu hồi.

### 2.3 Modal Thu hồi (RevokeModal)
- Sử dụng thành phần dùng chung `ConfirmModal` với sắc thái `tone="danger"`.
- Bắt buộc nhập lý do thu hồi (tối thiểu 3 ký tự).
- Nút "Xác nhận thu hồi" bị vô hiệu hóa khi chưa nhập đủ lý do.
- Cảnh báo rõ ràng: "Thao tác này không thể hoàn tác. Thông báo sẽ bị gỡ bỏ tức thì khỏi hộp thư của tất cả người học".

---

## 3. Quy chuẩn Thị giác & Trợ năng (Accessibility)
- **Màu sắc & Độ tương phản:**
  - Nút Primary sử dụng token `bg-primary-solid` (`#3A8200`) đảm bảo độ tương phản chữ trắng ≥ 4.5:1 (đạt chuẩn WCAG AA).
  - Nút Danger sử dụng token `bg-danger-solid` (`#D32F2F`).
  - Màu nền chung `#F8F9F7`, bề mặt `#FFFFFF`, đường kẻ biên `#E5E7EB`.
- **Trạng thái & Rung giật thị giác:**
  - Không lạm dụng hiệu ứng hoạt ảnh phức tạp; Drawer và Modal có thời gian chuyển cảnh 200ms tinh gọn.
  - Hỗ trợ đầy đủ phím Escape để đóng nhanh Drawer / Modal.
  - Phím Tab được bẫy an toàn bên trong Modal (Focus Trap).
