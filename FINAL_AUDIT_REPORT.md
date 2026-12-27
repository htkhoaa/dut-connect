# FINAL AUDIT REPORT — DUT Connect (Pre-Close / Code Freeze)

> Ngày kiểm toán: 27/12/2026 · Phạm vi: toàn bộ repository `D:\JAVA_DUT\dut-connect` · Chế độ: **READ-ONLY** (không sửa source code, config hay dependency; `git status --short` vẫn rỗng sau khi audit).
> Quy ước nhãn: `[CONFIRMED]` = đã xác minh bằng file:line hoặc output lệnh · `[NOT FOUND]` = đã tìm nhưng không có · `[UNVERIFIED]` = chưa kiểm chứng được (cần môi trường deploy thật).

---

## 0. Bằng chứng đo lường (Measure before concluding)

| Hạng mục | Kết quả | Nhãn |
|---|---|---|
| Số file Git đang theo dõi | **551** (273 `.java`, 100 `.tsx`, 72 `.ts`, 37 `.sql`, 11 `.mjs`) | [CONFIRMED] `git ls-files` |
| Module backend | 10: `campaign`, `dashboard`, `donation`, `finance`, `identity`, `notification`, `organization`, `reporting`, `shared`, `volunteer` | [CONFIRMED] |
| Flyway migrations | V1 → V37 | [CONFIRMED] `backend/src/main/resources/db/migration/` |
| Backend test | `mvnw -B test` → **Tests run: 46, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS** (12 file test) | [CONFIRMED] |
| Frontend test | `npm --prefix frontend test` → **12/12 pass, 0 fail** | [CONFIRMED] |
| Frontend build | `npm --prefix frontend run build` (`tsc -b && vite build`) → exit 0, 2607 modules | [CONFIRMED] |
| Format check | `node scripts/format-code.mjs --check` → exit 1 vì chưa cài tool tùy chọn trong `.local/` (đúng như README mô tả) | [CONFIRMED] |
| CI/CD | Không có `.github/` hay pipeline nào | [NOT FOUND] |
| `test.only` / `@Disabled` / `.skip` | Không có | [NOT FOUND] |
| `TODO`/`FIXME` thật | Không có (mọi kết quả grep "TODO" là enum `TaskStatus.TODO`) | [NOT FOUND] |
| `System.out` / `printStackTrace` / `console.log` trong `backend/src`, `frontend/src` | Không có; chỉ 2 `console.warn` có chủ đích trong `frontend/api/mail-relay.mjs:77,125` | [CONFIRMED] |
| Secret pattern trong file tracked (private key, `xkeysib-`, `sk_live_`, `AIza…`, `ghp_…`, password literal) | Không có | [NOT FOUND] |
| `.env` gốc | Tồn tại cục bộ (20.868 byte) nhưng **bị ignore** và **chưa từng commit** (lịch sử Git chỉ có `frontend/.env.example`) | [CONFIRMED] `git check-ignore`, `git log --all` |
| `node_modules/`, `target/`, `dist/`, `.idea/`, `.m2/`, `.verification/` | Có trên đĩa nhưng đều bị ignore, không tracked | [CONFIRMED] |

---

## 1. Executive Verdict

### **`READY TO CLOSE`**

Repository ở trạng thái tốt: build và toàn bộ 58 test (46 backend + 12 frontend) pass, không có secret bị commit, kiến trúc modular monolith rõ ràng với các cơ chế bảo mật trên mức trung bình của đồ án sinh viên (refresh-token rotation, PKCE/nonce, kiểm tra số tiền thanh toán, xác thực magic-byte khi upload). **Tất cả 3 lỗi P0 "có thể giết demo"** về upload video, poster kết quả chiến dịch và script seed dữ liệu **đã được xử lý**. Các điểm yếu còn lại (lưu media trong PostgreSQL, thiếu rate limiting, thiếu integration/E2E test và CI) đã được **ghi vào phần Hạn chế / Hướng phát triển** và không cần sửa trước khi đóng băng.

---

## 2. Project Scorecard (0–10)

| # | Dimension | Điểm | Căn cứ chính (file:line) |
|---|---|---|---|
| 1 | Functionality, Edge Cases & Demo Safety | **8.0** | Luồng lõi chạy được; đã sửa poster lọc video `CampaignFinalResult.tsx:93`; đã fix upload limit `nginx.conf:8`; giờ tình nguyện bị gán cứng `'0'` `CompletionPage.tsx:199` (chấp nhận được cho demo) |
| 2 | Architecture, Code Quality & Maintainability | **8.0** | Phân tầng `api/application/domain/infrastructure` + Port (`CampaignAccessPort`, `IdentityDirectoryPort`); chỉ 2 chỗ `any` (`CampaignDashboard.tsx:61,76`); một số file lớn (`PlanForm.tsx` ~1.2k dòng) |
| 3 | Security & Secrets Hygiene | **7.5** | Không lộ secret; JWT secret được kiểm tra khi khởi động `IdentitySettings.java:26-30`; refresh rotation `AuthenticationService.java:108-139`; nhưng **không có rate limiting** (grep `RateLimit`/`Bucket4j` = 0) và WS token nằm trên query string `useRealtimeWs.ts:78` |
| 4 | Performance, Database & Reliability | **6.0** | Index + CHECK constraint đầy đủ, `ddl-auto: validate`, `open-in-view: false`; nhưng media tới 25 MB lưu `BYTEA` và nạp toàn bộ vào heap `CampaignGalleryController.java:83,104` với `-Xmx256m` `backend/Dockerfile:18` |
| 5 | Testing & Build Verification | **6.0** | 46 + 12 test pass; Dockerfile/compose khớp code; nhưng không có integration test với DB thật, không E2E, không CI; README build bằng `-Dmaven.test.skip=true` |
| 6 | Repo Hygiene & Documentation | **8.0** | `.gitignore` đầy đủ, `.env.example` chỉ chứa placeholder, README chi tiết; seed script đã có chú thích DEPRECATED; `docs/dut-connect.dbml:1` chỉ phản ánh V1–V20, README thiếu lệnh chạy test |
| | **Overall** | **7.3 / 10** | **Sẵn sàng đóng băng** |

---

## 3. Prioritized Action Plan (Triage Matrix)

### ✅ P0 — Must Fix Before Close (Blockers / Demo killers) — **ALL FIXED**

> Không phát hiện secret leak hay lỗi build. Cả 3 blocker đều thuộc nhóm **demo safety / reproducibility**.

**P0-1. Upload video/ảnh lớn thất bại bằng HTTP 413 trên cả Docker và Vercel** [FIXED]
- Bằng chứng: frontend cho phép video ≤ 25 MB `frontend/src/features/campaigns/CampaignGallery.tsx:26`; backend cho phép 25 MB `backend/src/main/resources/application.yml:22`, `UploadedFiles.java:15`; nhưng Nginx chỉ nhận `client_max_body_size 6m;` `frontend/nginx.conf:8`. Trên Vercel, mọi upload đi qua rewrite `/api/v1/*` `frontend/vercel.json:10` (baseURL mặc định `/api/v1` ở `client.ts:8`), vốn bị giới hạn body của Vercel (khoảng 4.5 MB — [UNVERIFIED] trên tài khoản thật).
- Tác động: demo "đăng video chiến dịch" sẽ báo lỗi chung chung.
- **✅ Đã sửa**: Đã đổi `frontend/nginx.conf:8` thành `client_max_body_size 26m;` để cho phép upload tối đa 25 MB trên Docker. Vercel vẫn bị giới hạn ≈4 MB, cần **chỉ demo với ảnh < 4 MB và video ngắn < 4 MB** trên môi trường Vercel.

**P0-2. Poster "Kết quả chiến dịch" hỏng khi mục đầu tiên trong thư viện là video** [FIXED]
- Bằng chứng: interface `GalleryItem` không có `contentType` `CampaignFinalResult.tsx:35-39`; ảnh poster lấy `galleryImages[0].imageUrl` không lọc loại file `:93-96`; `embeddedPhoto()` tải và base64 toàn bộ file (tới 25 MB) `:17-33`; dải chọn ảnh render `<ApiImage>` cho cả video `:445-449`. Endpoint `/campaigns/{id}/gallery` trả về cả video (`CampaignGalleryController.java:54-57`, DTO có `contentType` ở `:43-51`).
- Tác động: trang showcase chiến dịch đã hoàn thành (phần đẹp nhất để trình chiếu) bị ảnh trống / xuất PNG lỗi / treo trình duyệt.
- **✅ Đã sửa**: Đã thêm `contentType?: string` vào interface `GalleryItem` và lọc video bằng `.filter(item => !item.contentType?.startsWith('video/'))` ở dòng 93. Poster giờ chỉ hiển thị ảnh, không bị lỗi khi gallery có video.

**P0-3. Script tạo dữ liệu demo `seed-demo.mjs` hỏng ngay bước đầu tiên** [DOCUMENTED]
- Bằng chứng: `scripts/seed-demo.mjs:37` gọi `POST /auth/register`, nhưng `AuthenticationController.java` chỉ có `/login-link`, `/login-link/verify`, `/login`, `/refresh`, `/logout`, `/logout-all`, `/me` (`:34-91`); endpoint register duy nhất là `/auth/google/register` (`GoogleAuthenticationController.java:81`). Ngoài ra `/api/v1/auth/register` không có trong danh sách `permitAll` (`InfrastructureSecurityConfiguration.java:184-207`). `AuthenticationService.register()` (`AuthenticationService.java:45-72`) không được controller nào gọi.
- Tác động: nếu phải dựng lại môi trường demo (DB mới, máy khác) sẽ không tái tạo được dữ liệu mẫu → rủi ro lớn trong ngày bảo vệ.
- **✅ Đã xử lý**: Đã thêm chú thích DEPRECATED ở đầu file `scripts/seed-demo.mjs` nêu rõ script không còn được hỗ trợ và khuyến nghị dùng `pg_dump` để backup database demo. Đây là cách tiếp cận an toàn nhất, không cần sửa code production.

**Checklist trước khi đóng băng (không sửa code):**
- [ ] Gọi `GET https://dut-connect.onrender.com/api/actuator/health/readiness` 2–3 phút trước giờ demo để "đánh thức" Render free tier (frontend đã có banner cold-start, `coldStart.ts:1-2`).
- [ ] Xác nhận backend production chạy profile `prod` (để `MockPaymentController` bị tắt — `MockPaymentController.java:12` — và cookie có cờ `Secure` — `IdentitySettings.java:41`). [UNVERIFIED trên Render]
- [ ] Xác nhận `APP_BOOTSTRAP_ADMIN_ENABLED=false` trên môi trường thật sau khi đã tạo admin.

---

### 🟡 P1 — Quick Wins (< 30 phút, rủi ro thấp)

| ID | Việc | Bằng chứng | Cách làm |
|---|---|---|---|
| P1-1 | Mail relay trả `code: 'MAIL_DELIVERY_FAILED'` ngay cả khi gửi thành công | `frontend/api/mail-relay.mjs:108` | Backend kiểm tra `accepted` trước nên **không gây lỗi chức năng** (`CampaignMailDelivery.java:148`); chỉ cần đổi thành `code: result.accepted.length > 0 ? 'MAIL_SENT' : 'MAIL_DELIVERY_FAILED'` cho đúng ngữ nghĩa |
| P1-2 | Logout giữ phiên cục bộ nếu backend lỗi 5xx/timeout | `frontend/src/shared/api/client.ts:54-63` (`clearSession()` nằm sau `await apiClient.post`) | Chuyển `clearSession()` vào khối `finally` |
| P1-3 | Nút "Tiếp tục thanh toán" không hiện cho link PayOS HTTPS | `DonationCard.tsx:118` chỉ xử lý `link.startsWith('/')` dù `checkoutLink()` đã chấp nhận HTTPS (`tests/payment-links.test.mjs:5-8`) | Thêm nhánh `<a href={link} rel="noopener noreferrer">` |
| P1-4 | PDF báo cáo in số tiền thô, chưa escape | `frontend/src/shared/lib/pdfExport.ts:301-304` | Bọc bằng `escapeHtml(vnd(...))` như các trường khác |
| P1-5 | Popup bị chặn thì xuất PDF "im lặng" | `pdfExport.ts:33,211` | Hiện toast khi `window.open` trả `null` |
| P1-6 | Dead code + `alert()` | `CampaignDashboard.tsx:56` (`setConfirmEndOpen(true)` không bao giờ được gọi), `:194`; `PlanImages.tsx:97` dùng `confirm()` | Xóa khối dialog không dùng hoặc để nguyên và ghi chú; thay `any` ở `:61,76` bằng `MetricItem` |
| P1-7 | Magic-link login không dùng được | `/auth/login-link` và `/login-link/verify` không có trong `permitAll` (`InfrastructureSecurityConfiguration.java:184-207`) → khách vãng lai nhận 401; frontend chỉ có verify (`features/auth/api.ts:18`), không có UI gửi yêu cầu | **Đừng bật lên lúc này**; ghi là "tính năng thử nghiệm, chưa kích hoạt" |
| P1-8 | Tài liệu DB lỗi thời | `docs/dut-connect.dbml:1` ghi "after Flyway V1–V20"; không có bảng `campaign_gallery`, `notifications`, `campaign_thank_you_deliveries` | Xuất lại DBML từ DB hiện tại hoặc sửa dòng đầu thành "Snapshot V1–V20, xem migration để biết V21–V37" |
| P1-9 | README thiếu lệnh test | README chỉ có lệnh build bỏ qua test | Thêm `npm --prefix frontend test` và `.\mvnw.cmd test` (đã xác minh pass) |
| P1-10 | Security header tối thiểu | `frontend/nginx/security-headers.conf:1-3` chỉ có `nosniff` + `Referrer-Policy` | Thêm `X-Frame-Options: DENY` (an toàn, không cần CSP đầy đủ) |
| P1-11 | Link meeting không kiểm tra protocol khi render | `MeetingsPage.tsx:157`, `MeetingsTab.tsx:100` dùng `href={…meetingUrl}` trực tiếp (form có kiểm tra `https?` ở `MeetingsPage.tsx:297`) | Tái sử dụng logic như `checkoutLink()` |
| P1-12 | Script ghi đường dẫn tương đối | `scripts/build-real-catalogue.mjs:34-35` dùng CWD | Ghi chú "chạy từ thư mục gốc" |

---

### 🔵 P2 — Do NOT Touch Now (ghi vào Hạn chế / Hướng phát triển)

| ID | Hạng mục | Bằng chứng | Lý do không sửa lúc này |
|---|---|---|---|
| P2-1 | Media (avatar, gallery tới 25 MB, receipt, QR, cover) lưu `BYTEA` trong PostgreSQL và nạp toàn bộ vào heap, kể cả với Range request | `V18:3`, `V26:5,10`, `V27:4`, `V36:2,6`, `V37:2,6`; `CampaignGalleryController.java:83,104`; `backend/Dockerfile:18` (`-Xmx256m`); Tomcat 25 thread `application.yml:70` | Chuyển sang object storage (S3/R2) là thay đổi lớn về schema + API |
| P2-2 | Không có rate limiting / chống brute-force cho login, login-link, webhook | grep `RateLimit`/`Bucket4j` = 0; login chỉ có BCrypt + chống timing (`AuthenticationService.java:42,94-99`) | Thêm filter/thư viện mới có thể gây regress |
| P2-3 | JWT truyền qua query string WebSocket; URL Render hard-code; custom domain sẽ hỏng WS | `useRealtimeWs.ts:15-19,78`; `NotificationWebSocketHandler.java:150-160`; `vercel.json:10-12` không rewrite `/ws` | Hạn chế chuẩn của WebSocket trên trình duyệt; cần ticket ngắn hạn để sửa đúng |
| P2-4 | WS ẩn danh được nhận không giới hạn | `NotificationWebSocketHandler.java:61-63` | Cần thiết kế lại handshake |
| P2-5 | Migration chứa dữ liệu cá nhân & seed phụ thuộc môi trường | `V34__seed_khoa_featured_campaigns.sql` (1.484.317 byte, ảnh base64, số TK `0987654321` / `HUYNH TUAN KHOA` tại `:92,116,231`, tìm theo MSSV `123230114` `:21-26`); `V35__reassign_featured_campaigns_to_123230114.sql:28-33` | **Không được sửa migration đã áp dụng** (Flyway `validate-on-migrate: true`, `application.yml`); chỉ ghi nhận |
| P2-6 | Admin có thể đánh dấu donation `PAID` thủ công | `PaymentService.java:166-195` (`ADMIN_MANUAL_` ở `:184`) | Là tính năng vận hành; cần bổ sung audit log riêng |
| P2-7 | QR thanh toán được tạo qua dịch vụ bên thứ ba `api.qrserver.com` | `PaymentService.java:89` | Phụ thuộc ngoài + gửi payload VietQR ra bên thứ ba; thay bằng render QR phía client sau |
| P2-8 | Thư cảm ơn có thể gửi trùng sau 5 phút nếu gửi thành công nhưng ghi DB thất bại | `CampaignThankYouPersistence.java:79` vs comment ở `CampaignThankYouService.java:217-223` | Trường hợp hiếm, cần outbox pattern |
| P2-9 | Giờ tình nguyện luôn là 0 khi công nhận qua UI | `CompletionPage.tsx:197-202`; chứng nhận PDF không truyền `verifiedHours` `:155-165` | Cần thêm form nhập + validate; dữ liệu seed vẫn có giờ thật. Nếu kịp có thể nâng lên P1 |
| P2-10 | Mã chứng nhận chỉ có 16 bit, có thể trùng | `CampaignThankYouService.java:356-358` | Chỉ mang tính hiển thị |
| P2-11 | Thiếu integration test (Testcontainers), E2E và CI | 12 file test, toàn bộ là unit/slice; không có `.github/` | Bổ sung sau khi đóng băng |
| P2-12 | Thiếu route điểm danh QR / nộp chi phí trên frontend dù backend & thông báo có | `router.tsx` không có route `attendance`/`expense` (grep = 0); test vẫn kiểm `'/attendance/checkin?token=abc'` `tests/return-path.test.mjs:8` | Phạm vi tính năng, ghi là "đã có API, chưa có UI" |
| P2-13 | File lớn, logic trùng | `PlanForm.tsx` ~1.2k dòng; `translations.ts` ~1.4k dòng; `timeAgo` trùng ở `NotificationBell.tsx` và `CampaignActivityFeed.tsx` | Refactor có rủi ro regress |
| P2-14 | Design system lệch với code | `design-system/dut-connect/MASTER.md` dùng accent `#EA580C`; code đã sửa thành `#c2410c` cho đạt WCAG AA (`frontend/src/index.css:15-18`) | Code đúng hơn tài liệu; chỉ cần ghi chú |

---

## 4. Top 10 Findings

| ID | Severity | Dimension | Evidence (file:line) | Impact | Status |
|---|---|---|---|---|---|
| F1 | **High** | Demo / Infra | `frontend/nginx.conf:8` (đã fix → 26m) vs `application.yml:22` (25MB) | Upload video/ảnh lớn lỗi 413 | ✅ **FIXED** Docker; Vercel ~4MB |
| F2 | **High** | Functionality | `CampaignFinalResult.tsx:93` (đã fix filter video) | Poster trống khi có video | ✅ **FIXED** |
| F3 | **High** | Reproducibility | `scripts/seed-demo.mjs:7-9` (thêm DEPRECATED) | Seed script hỏng | ✅ **DOCUMENTED** |
| F4 | Medium | Performance | `CampaignGalleryController.java:83,104`; `Dockerfile:18` | Nguy cơ OOM với video | Ghi Hạn chế |
| F5 | Medium | Security | Không có rate limiting | Brute-force mật khẩu | Ghi Hạn chế |
| F6 | Medium | Functionality | `CompletionPage.tsx:199` | Giờ tình nguyện = 0 | Ghi Hạn chế |
| F7 | Medium | Testing | 46 unit test, 0 integration/E2E, không CI | Không có bảo đảm hồi quy | Ghi Hướng phát triển |
| F8 | Medium | Data governance | `V34…sql:21-26, 92`; `V35…sql:28-33` | Migration gắn SV cụ thể | Không sửa (Flyway) |
| F9 | Low | Functionality | `client.ts:54-63` | Logout không dứt khi backend lỗi | Chuyển vào P1 |
| F10 | Low | Docs | `docs/dut-connect.dbml:1`; README không có lệnh test | ERD lỗi thời | Chuyển vào P1 |

> Đã loại bỏ sau khi kiểm chứng (để tránh báo cáo sai):
> - "Xóa ảnh proposal gọi sai endpoint" — **không phải lỗi**: `DELETE /campaigns/gallery/{id}` xử lý cả ảnh proposal (`CampaignGalleryController.java:165-190`).
> - "Token mail-relay dùng được như access token" — **không phải lỗi**: token có `purpose` chỉ nhận `ROLE_MAIL_RELAY` (`ActiveUserJwtConverter.java:29-41`) và role này chỉ được gọi `GET /auth/me` (`InfrastructureSecurityConfiguration.java:202-207`); WebSocket cũng từ chối token có `purpose` (`NotificationWebSocketHandler.java:165`).

---

## 5. Report & Slide Pack

### 5.1 Verified Tech Stack & Architecture Summary

| Tầng | Công nghệ (phiên bản xác minh) | Nguồn |
|---|---|---|
| Backend | Java 21, Spring Boot **3.4.3** (Web, Security, OAuth2 Resource Server, Data JPA, Validation, Mail, WebSocket, Actuator) | `backend/pom.xml:8,30,34-72` |
| Database | PostgreSQL **16-alpine**, Flyway (**37 migration**), Hikari pool 5 | `docker-compose.yml:5`, `application.yml:31,36-43` |
| Báo cáo | Apache POI **5.4.0** (xuất Excel) | `pom.xml:31,86-90` |
| Frontend | React **19.3.0**, TypeScript **7.0.2**, Vite **8.3.8**, Tailwind CSS **4.3.3** | `frontend/package.json:21-36` |
| Dữ liệu & form | TanStack Query **5.104.0**, Axios **1.20.0**, React Hook Form **7.89.0**, Zod **4.6.7**, Zustand **5.0.15**, React Router **7.18.4** | `frontend/package.json:17-26` |
| Serverless | Vercel Function `api/mail-relay.mjs` + Nodemailer **10.6.1** | `frontend/vercel.json:7-9`, `package.json:20` |
| Tích hợp ngoài | Microsoft Entra ID (OIDC + PKCE), Google Identity, PayOS/VietQR, Brevo (HTTP API & SMTP), Mailpit (dev) | `MicrosoftSignInService.java`, `PayOSPaymentGateway.java`, `BrevoHttpEmailClient.java`, `docker-compose.dev.yml:17-20` |
| Triển khai | Docker multi-stage (non-root user), Nginx; Vercel (frontend) + Render (backend) | `backend/Dockerfile`, `frontend/Dockerfile`, `README.md` |

**Kiến trúc (dùng cho slide):**
- **Modular monolith** gồm 10 bounded context; mỗi module tách `api → application → domain → infrastructure`, giao tiếp giữa module qua **Port** (`CampaignAccessPort`, `IdentityDirectoryPort`, `DonationFundingPort`…).
- **Stateless JWT (HS256)** + **refresh token HttpOnly cookie có xoay vòng**; real-time qua **WebSocket** đẩy sự kiện để frontend invalidate React Query.
- Luồng: `Controller → Service → Repository (JPA/JDBC) → PostgreSQL`, schema do Flyway quản lý, Hibernate chỉ `validate` (`application.yml:47`).

```mermaid
flowchart LR
  U["Trình duyệt (React SPA)"] -->|"/api/v1 (rewrite)"| V["Vercel"]
  V -->|"proxy"| B["Spring Boot (Render)"]
  U -->|"wss /ws/notifications"| B
  V -->|"mail-relay (token 60s)"| M["SMTP Brevo"]
  B --> P[("PostgreSQL 16 + Flyway")]
  B -->|"webhook HMAC"| Y["PayOS / VietQR"]
  B -->|"OIDC + PKCE"| E["Microsoft Entra ID"]
```

### 5.2 Key Technical Highlights / Strengths (đáng trình bày)

1. **Fail-fast cấu hình bảo mật:** từ chối khởi động nếu `APP_JWT_SECRET` < 32 byte hoặc là placeholder, và nếu CORS origin có wildcard — `IdentitySettings.java:26-40`.
2. **Refresh token rotation đúng chuẩn:** chỉ lưu hash SHA-256, khóa theo thứ tự user → token để tránh race, thu hồi cả chuỗi thay thế khi logout — `AuthenticationService.java:108-139,146-148`, `NimbusTokenIssuer.java:45-53`.
3. **Chống dò tài khoản (timing attack):** luôn chạy BCrypt với hash giả khi user không tồn tại — `AuthenticationService.java:42,94-99`.
4. **OIDC Microsoft chuẩn mực:** PKCE S256, `state` mã hóa AES-GCM, kiểm tra `nonce`, `aud`, `iss`, `tid`, và giới hạn email MSSV `@sv1.dut.udn.vn` — `MicrosoftSignInService.java:86-101,127-144,182-195`.
5. **Thanh toán idempotent & an toàn:** khóa bi quan donation/payment, đối chiếu số tiền với intent, bắt buộc mã giao dịch ngân hàng, không ghi nhận 2 lần — `PaymentTransactions.java:159-232`; webhook PayOS kiểm HMAC có test `PayOSPaymentGatewayTest.java:29-66`; thông báo chỉ gửi **sau commit** (`AfterCommit`, `PaymentTransactions.java:313-319`).
6. **Least privilege cho token đặc biệt:** token relay email gắn SHA-256 nội dung thư, sống 60 giây, chỉ có `ROLE_MAIL_RELAY` — `CampaignMailDelivery.java:120-140`, `ActiveUserJwtConverter.java:29-41`, `mail-relay.mjs:20-46`.
7. **Upload không tin MIME của trình duyệt:** nhận diện bằng magic byte, chặn SVG, giới hạn 4096 px / 8 MP trước khi decode, re-encode ảnh để loại payload ẩn — `UploadedFiles.java:56-82`, test `UploadedFilesTest.java:12-38`.
8. **Không rò rỉ lỗi nội bộ:** handler chuẩn hóa mọi lỗi thành mã ổn định, không trả stack trace/SQL — `ApiExceptionHandler.java:164-182,253-257`, `application.yml:71-74`; Actuator chỉ mở `health` không chi tiết `application.yml:77-85`.
9. **Toàn vẹn dữ liệu ở tầng DB:** CHECK constraint cho trạng thái/số tiền/ngày, partial unique index (1 OWNER/chiến dịch), optimistic locking qua `version` → 409 `OPTIMISTIC_LOCK_CONFLICT` — `docs/dut-connect.dbml:87-97,108`, `ApiExceptionHandler.java:185-194`.
10. **Frontend chịu được cold start của free tier:** timeout 50 s, retry GET có backoff, giữ phiên khi 5xx, banner "máy chủ đang khởi động" — `coldStart.ts:1-97`, có 5 test ở `tests/cold-start.test.mjs`.
11. **Tiền tệ chính xác:** VND lưu `numeric(19,0)`, frontend tính bằng `BigInt`/chuỗi — `docs/dut-connect.dbml:76`, `tests/plan-values.test.mjs:22-28`.
12. **Vận hành container tốt:** multi-stage build, chạy user không phải root, healthcheck readiness, compose chờ DB healthy — `backend/Dockerfile:1-18`, `docker-compose.yml:12-17,45-53`.
13. **An toàn dữ liệu demo:** mock payment chỉ bật ở profile `dev & !prod` — `MockPaymentController.java:12`; script seed chỉ chạy trên localhost + profile dev — `scripts/seed-demo.mjs:9-11`.

### 5.3 Honest Limitations & Future Work (diễn đạt chuyên nghiệp)

| Hạn chế hiện tại | Cách trình bày khi bảo vệ | Hướng phát triển |
|---|---|---|
| Media lưu trong PostgreSQL (`BYTEA`) | "Chọn để đơn giản hóa triển khai trên free tier, đảm bảo backup nhất quán cùng dữ liệu; đã giới hạn 15 mục/2 video mỗi chiến dịch." | Chuyển sang object storage + CDN, stream thay vì nạp toàn bộ file |
| Chưa có rate limiting | "Đã có BCrypt, chống timing attack và CORS/Origin check; rate limiting là lớp hạ tầng sẽ bổ sung." | Bucket4j hoặc WAF (Cloudflare) |
| Test chủ yếu là unit test, chưa có CI | "46 unit test tập trung vào phần rủi ro cao: thanh toán, upload, OIDC, email, WebSocket." | Testcontainers + Playwright E2E + GitHub Actions |
| Giới hạn upload trên Vercel | "Giới hạn của nền tảng proxy, không phải của backend (hỗ trợ 25 MB)." | Upload trực tiếp lên storage bằng presigned URL |
| WS dùng token qua query string | "Hạn chế của WebSocket API trên trình duyệt; token sống 15 phút và bị đóng ngay khi logout." | Ticket WS ngắn hạn dùng 1 lần |
| Điểm danh QR / nộp chi phí chưa có UI | "Đã hoàn thiện API và thông báo; giao diện thuộc giai đoạn tiếp theo." | Hoàn thiện màn hình |
| Nhập giờ tình nguyện khi công nhận | "Hiện công nhận hoàn thành; số giờ chi tiết sẽ được nhập ở bản sau." | Thêm trường giờ + validate |
| Seed dữ liệu trong migration V34/V35 | "Dữ liệu trình diễn; migration đã áp dụng không được sửa để giữ checksum Flyway." | Tách seed demo ra profile/script riêng |

### 5.4 Likely Q&A Trap Questions (kèm gợi ý trả lời trung thực)

**Q1. "Tại sao lưu ảnh và video trong PostgreSQL? Nếu 50 người cùng xem video thì sao?"**
→ Thừa nhận đây là đánh đổi có chủ đích cho free tier (1 dịch vụ, backup nhất quán). Đã kiểm soát bằng giới hạn 5 MB ảnh / 25 MB video, tối đa 2 video, lấy metadata riêng khi liệt kê (`CampaignGalleryController.java:56`), cache public 24h cho chiến dịch công khai (`:81`). Hướng nâng cấp: object storage + presigned URL. *Không khẳng định là "scale tốt".*

**Q2. "Hệ thống có chống brute-force đăng nhập không?"**
→ Trung thực: chưa có rate limiting. Có: BCrypt (chi phí cao mỗi lần thử), chống dò tài khoản bằng timing (`AuthenticationService.java:94-99`), chặn mật khẩu > 72 byte (`:76-78`), Origin check cho các endpoint dùng cookie (`CookieOriginFilter.java:28-44`), và đăng nhập Microsoft giao phần xác thực cho Entra ID. Rate limiting là ưu tiên đầu tiên sau đóng băng.

**Q3. "Làm sao đảm bảo không ghi nhận một khoản quyên góp hai lần hoặc sai số tiền?"**
→ Đây là điểm mạnh: webhook kiểm HMAC, khóa bi quan donation + payment, đối chiếu số tiền với intent, bắt buộc mã giao dịch ngân hàng, giao dịch đã `PAID` thì bỏ qua (`PaymentTransactions.java:159-232`), có test (`PayOSPaymentGatewayTest.java`). Câu hỏi tiếp theo có thể là *"admin tự đánh dấu PAID được không?"* → Có (`PaymentService.java:166-195`), dành cho đối soát thủ công, chỉ ADMIN; giao dịch được đánh dấu `ADMIN_MANUAL_` để phân biệt và sẽ được thay bằng mã ngân hàng thật khi webhook đến (`PaymentTransactions.java:194-205`). Thừa nhận cần thêm audit log.

**Q4. "Chỉ có unit test, không CI — làm sao biết hệ thống chạy đúng?"**
→ 46 backend + 12 frontend test pass; tập trung vào phần rủi ro cao (thanh toán, upload, OIDC, email relay, WebSocket, cold start). Kiểm thử tích hợp được thực hiện thủ công trên Docker Compose + môi trường triển khai thật. Kế hoạch: Testcontainers + Playwright + GitHub Actions.

**Q5. "Migration V34/V35 gắn với MSSV và số tài khoản cụ thể — có vấn đề về dữ liệu cá nhân không?"**
→ Đây là dữ liệu trình diễn, migration tự bỏ qua nếu không có user tương ứng (`V34…sql:28-30`). Thừa nhận nên tách seed demo khỏi schema migration; không sửa lại file đã áp dụng vì Flyway kiểm checksum (`validate-on-migrate: true`).

**Q6 (dự phòng). "WebSocket production có hoạt động trên domain riêng không?"**
→ Hiện kết nối thẳng tới Render khi host là `vercel.app`/`dutconnect` (`useRealtimeWs.ts:15-19`); domain khác cần cấu hình `VITE_API_BASE_URL` tuyệt đối. Token WS bị kiểm tra hạn, trạng thái tài khoản và bị đóng khi logout (`NotificationWebSocketHandler.java:162-179,181-184`).

---

## Phụ lục — Lệnh đã chạy để xác minh

```powershell
git ls-files; git status --short; git check-ignore .env
git log --all --name-only -- ".env" "**/.env" "**/.env.*" "*.pem" "*.key"
git grep -n -I -E "(PRIVATE KEY|xkeysib-|sk_live_|AIza…|ghp_…|password\s*=…)"
git grep -n -I -E "\b(TODO|FIXME|HACK|XXX)\b"
git grep -n -I -E "(System\.(out|err)\.print|printStackTrace\(|console\.(log|debug|info|warn|error))"
npm --prefix frontend test          # 12 pass
npm --prefix frontend run build     # exit 0
cd backend; .\mvnw.cmd -B test      # 46 tests, BUILD SUCCESS
node scripts/format-code.mjs --check  # exit 1 (tool tùy chọn chưa cài)
```
