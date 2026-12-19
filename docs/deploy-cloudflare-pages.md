# Deploy lên Cloudflare Pages

Hướng dẫn cho chủ dự án tự làm trên Cloudflare dashboard. Không ghi secret
(email nhận, khóa API) vào repo, `.env.example`, biến `VITE_*` hay chat.

## 1. Chuẩn bị

- Repo GitHub: `quangsang15/portfolio-nqs` (nhánh `main`).
- Tài khoản Cloudflare đã có domain (hoặc dùng domain mặc định
  `<project>.pages.dev` trước).
- Tài khoản Resend có domain đã xác minh và một địa chỉ gửi hợp lệ
  (`CONTACT_FROM`, dạng email trần như `contact@tenmien.com` hoặc
  `onboarding@resend.dev`).

## 2. Tạo Pages project

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git**.
2. Chọn repo `quangsang15/portfolio-nqs`.
3. Cấu hình build:
   - **Production branch:** `main`
   - **Framework preset:** None (hoặc Vite)
   - **Root directory:** để trống (repo root)
   - **Build command:** `npm run build`
   - **Build output directory:** `frontend/dist`
   - **Environment variable:** `NODE_VERSION=24` (cho cả Production và
     Preview; repo cũng có `.nvmrc` = `24`).
4. Lưu và deploy lần đầu. Cloudflare tự nhận thư mục `functions/` ở root
   (`functions/api/contact.ts` → `/api/contact`) và file `_routes.json` trong
   `frontend/dist` để chỉ gọi Function cho `/api/*`.

## 3. Biến môi trường và secret

Mở Pages project → **Settings → Variables and Secrets**. Thêm cho môi trường
**Production** (và Preview nếu muốn test ở preview):

| Tên | Giá trị | Ghi chú |
|---|---|---|
| `CONTACT_MODE` | `resend` | Bật gửi thật; đổi `disabled` để tắt |
| `CONTACT_TO` | email nhận đã xác nhận | Không đưa vào repo |
| `CONTACT_FROM` | địa chỉ gửi trần đã xác minh trên Resend | Không kèm tên hiển thị |
| `RESEND_API_KEY` | khóa Resend chỉ có quyền gửi | Chọn **Secret** |
| `CONTACT_MAX_SENDS_PER_MINUTE` | tuỳ chọn, mặc định 3 | Giới hạn mỗi client mỗi phút |
| `CONTACT_MAX_ATTEMPTS_PER_MINUTE` | tuỳ chọn, mặc định 12 | Số lần thử mỗi client mỗi phút |
| `CONTACT_MAX_TOTAL_SENDS_PER_MINUTE` | tuỳ chọn, mặc định 30 | Giới hạn tổng mỗi process mỗi phút |

Không cần `PUBLIC_ORIGIN` cho Pages Function (chỉ Node adapter cần). Thay đổi
biến cần deploy lại để có hiệu lực.

## 4. Kiểm tra sau deploy

- Mở `/vi#message`: nút Gửi bật nghĩa là kênh nhận đã sẵn sàng; bấm Gửi sẽ
  hiện bước xác nhận **Xác nhận gửi / Huỷ** trước khi gửi thật.
- `GET https://<domain>/api/contact` phải trả `{"status":"ready"}` (hoặc
  `disabled` nếu thiếu biến).
- Gửi một lời nhắn thật và xác nhận thư vào hộp thư nhận; HTTP `202` chỉ nghĩa
  là Resend đã nhận yêu cầu.
- Mở trực tiếp `/vi`, `/en` (không qua trang chủ) để chắc SPA fallback hoạt
  động; kiểm tra trên điện thoại thật.
- `robots` hiện là `index, follow`; thêm domain/canonical/OG image sau khi có
  domain chính thức.

## 5. Gắn domain

Pages project → **Custom domains** → **Set up a custom domain** → nhập domain.
Nếu domain nằm cùng tài khoản Cloudflare, DNS record được tạo tự động; nếu
không, trỏ CNAME về `<project>.pages.dev` theo hướng dẫn. HTTPS được cấp tự
động. Preview deployments của Pages tự có `X-Robots-Tag: noindex`.

## 6. Chặn spam

- **Tầng ứng dụng (đã có trong code):** kiểm tra same-origin (`Origin` +
  `Sec-Fetch-Site`), JSON, giới hạn body 12 KB/2.000 ký tự, honeypot `website`,
  chống trùng bằng idempotency key, giới hạn theo client + tổng theo process
  (mục 3), bước xác nhận ở UI.
- **Tầng edge (nên bật trên Cloudflare):** Security → **WAF** → **Rate limiting
  rules**: áp dụng cho `URI Path equals /api/contact` và `Method equals POST`,
  ví dụ 5 requests/phút/IP, hành động Block hoặc Managed Challenge. Có thể bật
  **Bot Fight Mode** (gói Free). Không bật request-body logging.
- **Tuỳ chọn mạnh hơn:** Cloudflare Turnstile (cần thêm site key/secret và
  widget ở frontend) — làm sau nếu vẫn thấy spam.

## 7. CI/CD

- **CI:** `.github/workflows/ci.yml` chạy `npm ci`, `format:check`, `lint`,
  `typecheck`, `test`, `build` trên mỗi push lên `main` và mỗi pull request.
- **CD:** Pages Git integration tự build và deploy mỗi lần push lên `main`; mỗi
  nhánh/PR khác có preview deployment riêng.
- Nên bật branch protection cho `main`, yêu cầu check **CI** đạt trước khi
  merge. Nếu muốn chỉ deploy khi CI đạt, dùng thêm GitHub Actions workflow gọi
  `wrangler pages deploy` với `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` để
  ở GitHub Secrets (không đặt trong repo).

## 8. Xử lý sự cố nhanh

- `/api/contact` trả `404`: kiểm tra `functions/api/contact.ts` ở root repo,
  `frontend/dist/_routes.json` có trong build và Function đã được deploy.
- `/api/contact` trả `{"status":"disabled"}`: thiếu biến trong Pages project,
  sai tên biến, hoặc chưa deploy lại sau khi sửa.
- Gửi thất bại `502`/`failed`: kiểm tra domain gửi đã xác minh trên Resend,
  `CONTACT_FROM` đúng là email trần, `RESEND_API_KEY` còn hiệu lực.
- Build lỗi Node/engine: đặt `NODE_VERSION=24` trong build environment.
- Rollback: Pages → Deployments → chọn bản trước → **Rollback**.

## 9. Chạy thử gửi thật ở máy (tuỳ chọn)

Đặt `RESEND_API_KEY`, `CONTACT_FROM`, `CONTACT_TO` trong `.env` ở gốc repo
(không commit) rồi chạy:

```bash
npm run dev -- --mode contact-live
```

Muốn tắt gửi thật, chạy lại `npm run dev` (mặc định tắt gửi).
