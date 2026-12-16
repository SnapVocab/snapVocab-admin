# Admin · Dashboard — Đặc tả màn hình

> **Rev 4 · 2026-12-08 · Gộp Dashboard và Phân tích thành một màn** (thay §1 bên dưới; §2 quy tắc "Cần xử lý" giữ nguyên). Lý do: 8 số/biểu đồ có ở cả hai màn với khung thời gian khác nhau (người học mỗi ngày, Coin phát/tiêu theo ngày, tỉ lệ tiêu/phát, số dư TB/người tính hai công thức, bán chạy, kệ chưa ai mua, lỗi scan, nhãn chưa có từ); Dashboard dùng cùng lúc 4 khung cố định (hôm nay, 7, 14, 30 ngày). Báo cáo đầy đủ (audit, ma trận KEEP/MERGE/SIMPLIFY/MOVE/REMOVE, 3 phương án, trước/sau, QA): https://claude.ai/artifact/PrBAoCbfy94K67G6d6hD6b
>
> | Tầng | Nội dung | Theo kỳ? |
> | :--- | :--- | :--- |
> | 1 | **Cần xử lý** (11 quy tắc, `runChecks`) | Không (hôm nay / 7 ngày như cũ) |
> | 2 | **Theo kỳ** 7 · 30 · 90 ngày, kèm một dòng nói kỳ áp dụng cho gì và không áp dụng cho gì | — |
> | 3 | **5 chỉ số chính** (`HeadlineStrip`), mỗi ô mở ngăn của nó: Học trong kỳ (+ hôm nay) · Nhớ khi ôn · Quay lại ở tuần 1 (theo tuần đăng ký, ghi "không theo kỳ") · Coin tiêu/phát · Lượt scan + kết luận lỗi | Có, trừ tuần 1 |
> | 4 | **Ngăn** `/dashboard/:tab`: **Học tập** (Người học mỗi ngày + Hôm nay; Hoạt động học + Nhớ khi ôn; Trạng thái thẻ, Độ chính xác, Chủ đề khó, Từ hay sai) · **Giữ chân** (cohort, còn học sau N tuần, chuỗi học kèm đang giữ chuỗi/Streak Freeze, nhóm cần chú ý) · **LiveOps** (Coin theo ngày + Cân bằng Coin; Nhiệm vụ hằng ngày = một bảng hoàn thành 7 ngày × Coin phát trong kỳ; Cửa hàng = Coin theo loại + hiệu quả vật phẩm + kệ chưa ai mua; Thay đổi gần đây) · **Scan** (lượt theo ngày + Hôm nay; phễu; độ tin cậy; thời gian và lỗi; nhãn chưa có từ) | Có; khối "Hôm nay" thì không |
>
> Mỗi số có một chỗ: tổng của kỳ nằm trên biểu đồ mà chúng cộng thành, không còn dải KPI thứ hai trong từng ngăn. Đã bỏ (trùng): biểu đồ 14 ngày của người học, Coin và scan; "Bán chạy 30 ngày"; kệ ảnh "chưa ai mua" thứ hai; "Lỗi scan 7 ngày"; "Nhãn chưa có từ 7 ngày"; "Tiêu / phát 7 ngày"; "Số dư TB/người" của overview; ô "Còn học ở tuần 4" và "Người học đã kích hoạt" (đã có trong bảng tuần và mẫu số); thanh trạng thái bán (thành một dòng meta). API, công thức và ngưỡng không đổi. Ngoại lệ so với rev 3: tỉ lệ tiêu/phát lên dải chỉ số, Coin phát/tiêu xuống ngăn LiveOps (vẫn một chỗ mỗi số, chờ PO xác nhận vị trí).

> **Rev 2 · 2026-10-20 · Scope: MOCK** (khối "Cần xử lý" của Cửa hàng/Nhiệm vụ, trạng thái catalog và "Thay đổi gần đây" là **NOW**).
> Hướng: **C · Bảng điều phối vận hành** (OQ-ADS-03). Nền tảng: [design.md](./design.md) rev 4 §3.7. Rev 2 (PD-ADS-21, chờ PO duyệt) giữ đủ mọi tầng, số liệu và 11 quy tắc; chỉ đổi cách trình bày:
> - "Cần xử lý" là danh sách việc theo mức độ: mỗi dòng có dấu mức độ, khu vực, "dữ liệu mẫu" nếu quy tắc đọc số mẫu, tiêu đề, chi tiết và nút mở đúng màn. Không còn lưới thẻ viền trái.
> - Tầng 2–4 gộp thành ba dải. Mỗi dải là một khung chia cột bằng đường kẻ: Vận hành scan \| Nhãn chưa có từ · Nhịp học \| Nhiệm vụ hằng ngày · Kinh tế Coin \| Cửa hàng.
> - Không còn nhãn "Mẫu"/"Dữ liệu thật" trên từng khối: notice đầu trang (gắn với cờ fixture) nói rõ phần nào là mẫu.
> - Mã lỗi scan hiện bằng nhãn (`domains/scan/labels.ts`), mã gốc nằm trong tooltip. Nút cảnh báo "nhãn chưa có từ" là "Mở AI Scan", vì ánh xạ nhãn chưa xây.
> Yêu cầu sản phẩm: F-ADM-10 (S), FR-13.06. Đánh giá: [admin_product_review_2026-10-19.md](../../../docs/reviews/admin_product_review_2026-10-19.md) §3.1, §6.

> **Rev 3 · 2026-11-29 (PO chốt):** thứ tự trở về hướng C: **"Cần xử lý" → dải KPI → các khối chi tiết**; ngày không có việc thì "Cần xử lý" là một dòng, nói rõ số quy tắc chưa đủ dữ liệu. Ngưỡng đọc lấy từ API (§2, OQ-DASH-01 đóng). P1: mỗi số có một vị trí chính (học hôm nay/7 ngày và Coin phát/tiêu 7 ngày ở dải KPI; tiêu/phát ở Kinh tế Coin). P2: "Thay đổi gần đây" hiện 3 sự kiện mới nhất, phần còn lại mở rộng. Số liệu không tính tài khoản `is_internal` (PD-ANL-02); khi API chưa có cờ hoặc chưa ai được đánh dấu, đầu trang ghi "Số liệu đang bao gồm tài khoản nội bộ".

## 1. Mục tiêu

Mỗi sáng người vận hành mở Dashboard để biết **cần làm gì**, không phải để ngắm KPI. Thứ tự trang theo đúng thứ tự trả lời:

| Tầng | Câu hỏi | Khối | Scope |
| :--- | :--- | :--- | :--- |
| 0 | Có quy tắc vận hành nào đang vỡ không? | **Cần xử lý** + danh sách "Quy tắc đã kiểm" | NOW (Cửa hàng, Nhiệm vụ) · MOCK (Scan, hiệu quả nhiệm vụ) |
| 1 | Toàn cảnh hôm nay? | Dải KPI chữ + sparkline: học hôm nay, học 7 ngày, scan hôm nay, Coin phát/tiêu 7 ngày. Xu hướng so với 7 ngày trước theo quy tắc §2 | NOW |
| 2 | Scan có chạy đúng không? | **Vận hành scan** (lượt, thành công, p50/p95, hàng đợi đầy, hết quota, 14 ngày, mã lỗi 7 ngày, cấu hình) · **Nhãn chưa có từ** | MOCK |
| 3 | Người học có học không? Nhiệm vụ nào bị bỏ qua? | **Nhịp học** (có mẫu số) · **Nhiệm vụ hằng ngày** (catalog thật + tỉ lệ hoàn thành mẫu) | MOCK · NOW |
| 4 | Kinh tế có cân không? | **Kinh tế Coin** (vào/ra 14 ngày, tiêu/phát, số dư TB) · **Cửa hàng** (trạng thái bán thật + bán chạy / chưa ai mua mẫu) | MOCK · NOW |
| 5 | Vừa có gì thay đổi? | **Thay đổi gần đây**: mốc tạo/phát hành/sửa của vật phẩm và mẫu nhiệm vụ | NOW |

**Không đưa lên Dashboard** (review §6): cohort/giữ chân dài kỳ (Phân tích), hạ tầng/storage, CEFR, SLA, Gems, League, "Snapshot mô phỏng".

## 2. Quy tắc "Cần xử lý"

Hàm thuần `runChecks` (`src/domains/admin-overview/mappers.ts`). Mỗi quy tắc luôn hiện trong cột "Quy tắc đã kiểm", đạt hay không. Nguồn chưa tải được thì quy tắc của nguồn đó **không** được tính là đạt: hiện banner lỗi kèm "Thử lại".

| ID | Quy tắc (trạng thái lành) | Nguồn | Mức khi vỡ | Mở tới |
| :--- | :--- | :--- | :--- | :--- |
| `mission-invariant` | Catalog đủ cấp 5 nhiệm vụ/ngày | Missions (NOW) | Nghiêm trọng; "Chưa kích hoạt" = Cảnh báo | `/missions` |
| `mission-reward-item` | Vật phẩm thưởng của nhiệm vụ đang bật còn Đã phát hành | Missions + Shop (NOW) | Không tồn tại = Nghiêm trọng (nhận thưởng lỗi); Nháp = Cảnh báo (nhận Coin dự phòng); Lưu trữ = Lưu ý | `/missions/:id` |
| `mission-budget` | Thưởng tối đa/người/ngày ≤ 85 Coin | Missions (NOW) | Cảnh báo | `/missions` |
| `shop-ending` | Không có vật phẩm đang bán hết hạn trong 7 ngày | Shop (NOW) | < 2 ngày = Cảnh báo, còn lại Lưu ý | `/shop/:id` |
| `shop-price` | Giá đang bán nằm trong dải cùng loại (×1,5; ≥ 3 mẫu) | Shop (NOW) | Cảnh báo | `/shop/:id` |
| `shop-stale-draft` | Không có bản nháp quá 14 ngày kể từ lần sửa cuối | Shop (NOW) | Lưu ý | `/shop/:id` |
| `scan-errors` | Tỉ lệ scan lỗi hôm nay ≤ 5% | Overview (MOCK) | > 15% = Nghiêm trọng | `/ai-scan` |
| `scan-p95` | p95 xử lý scan ≤ 10 giây | Overview (MOCK) | Cảnh báo | `/ai-scan` |
| `scan-queue` | Không có AI_QUEUE_FULL hôm nay | Overview (MOCK) | Cảnh báo | `/ai-scan` |
| `scan-unmapped` | Nhãn gặp ≥ 10 lượt/7 ngày đều có từ | Overview (MOCK) | Lưu ý | `/ai-scan` |
| `mission-completion` | Không mẫu nhiệm vụ nào có tỉ lệ hoàn thành chắc chắn dưới 25% (7 ngày). 0 lượt giao = Chưa có dữ liệu; 1–19 = Chưa kết luận; từ 20, Wilson 95%: cận trên < 25% = Vi phạm, cận dưới ≥ 25% = Đạt, còn lại Chưa kết luận | Overview + Missions | Lưu ý | `/missions/:id` |

- Sắp xếp: Nghiêm trọng → Cảnh báo → Lưu ý; cùng mức thì NOW trước MOCK.
- Có một đối tượng thì mở thẳng đối tượng đó, nhiều đối tượng thì mở danh sách.
- Ngưỡng Cửa hàng và Nhiệm vụ do PO duyệt 2026-11-29, đọc từ `overview.thresholds` (`thresholdsOf`; bản sao `DEFAULT_THRESHOLDS` khi chưa tải). Ngưỡng scan **chưa duyệt** (hoãn tới đợt scan/AI), vẫn là hằng `THRESHOLDS` và mọi kết luận scan ghi "ngưỡng gợi ý".
- Xu hướng của chỉ số đếm: so với kỳ trước cùng độ dài, đánh dấu từ ±15%; kỳ trước dưới 20 đơn vị thì hiện hai số đếm; kỳ trước 0 mà kỳ này có thì "Mới phát sinh" (`trendOf`).
- Tiêu / phát: dải tham chiếu 50–90%, gồm cả hai đầu; ngoài dải ghi "Tiêu dưới dải"/"Tiêu trên dải", không kết luận dư hay thiếu Coin; phát 0 Coin thì không có tỉ lệ.

## 3. Contract đề xuất

`GET /api/admin/overview` → `AdminOverview` (`src/domains/admin-overview/types.ts`): người học (đã kích hoạt, 7 ngày, hôm nay, 14 ngày, hoạt động hôm nay), scan (cấu hình, hôm nay, 14 ngày, mã lỗi 7 ngày), nhãn chưa có từ, Coin vào/ra 14 ngày, hiệu quả nhiệm vụ theo `code`, lượt mua 30 ngày theo `code`. Mọi chuỗi ngày theo `Asia/Ho_Chi_Minh`.

Đặc tả backend (nguồn và công thức từng trường, dữ liệu phải ghi thêm, migration, test): [admin_overview_backend.md](../../../docs/sa/admin_overview_backend.md).

Chạy dữ liệu mẫu sau cờ `VITE_ADMIN_OVERVIEW_FIXTURES` (mặc định bật ở dev). Fixture khớp màn Người học (cùng 48 người, 44 đã kích hoạt), mã nhiệm vụ của `MissionCatalogSeeder`, mã lỗi `ScanErrorCode`, cấu hình `application.yaml`.

## 4. Câu hỏi mở

| ID | Câu hỏi |
| :--- | :--- |
| OQ-DASH-01 | **Đóng 2026-11-29** (§2); ngưỡng scan hoãn tới đợt scan/AI |
| OQ-DASH-02 | "Thay đổi gần đây" chỉ có mốc thời gian; ai sửa gì cần `admin_audit_logs` (PD-ADS-10) |

## 5. Truy vết

| Nội dung | Code | Test |
| :--- | :--- | :--- |
| Quy tắc, sắp xếp, thay đổi gần đây | `domains/admin-overview/mappers.ts` | `tests/admin-overview.test.ts` (O1–O3, O5, O6) |
| Contract, fixture | `domains/admin-overview/{types,fixtures,api,queries}.ts` | O4 |
| Màn hình | `features/dashboard/{DashboardPage,blocks}.tsx` | O7 (render đủ tầng; cảnh báo từ số mẫu có nhãn; không lộ mã, không "invariant", không khái niệm ngoài scope) |
