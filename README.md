# NQS Portfolio / Iris

[![CI](https://github.com/quangsang15/portfolio-nqs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/quangsang15/portfolio-nqs/actions/workflows/ci.yml)

Iris is Nguyễn Quang Sáng’s bilingual, interactive portfolio built around the existing Iris v02 Blender scene. It opens on frame 62 and reshapes the same 24 leaves into two ribbons, a timeline and a passage.

## Mở / Chạy local · Open / Run locally

Node.js 24 + npm · Run commands from the repository root.

**VI** — Thử địa chỉ local đang chạy trước. Nếu chưa chạy, mở thư mục gốc của repo, dùng `npm ci` khi chưa cài thư viện rồi chạy `npm run dev`. Lệnh này mở cả frontend và API. Dùng địa chỉ **Local** Vite in ra, thêm `/vi` hoặc `/en`. Nếu gặp `command-lock` cho cùng dự án, mở địa chỉ trong thông báo, không cần chạy thêm lần nữa.

**EN** — Try the running local URL first. If the server is stopped, run `npm ci` in the repo root if dependencies are missing, then `npm run dev`. This starts both the frontend and API. Append `/vi` or `/en` to the **Local** URL printed by Vite. For a `command-lock` on this project, use the reported URL instead of starting a second server.

## Workspaces

```text
frontend/       React, Vite, index.html and public assets
backend/        Contact API, validation, mail adapters and API tests
functions/      Cloudflare Pages Function entry point for /api/contact
scripts/        Local startup for both workspaces
art/            Original Blender source, editable scene, key art and clip
```

One root lockfile pins both workspaces. ESLint, Prettier, TypeScript and Vitest are shared tools. Frontend and backend have independent build and test configurations. Tests live outside source in `frontend/tests/` and `backend/tests/`. To work on one side, use commands such as `npm run build --workspace frontend` or `npm test --workspace backend`.

The root launcher binds the Node API to a free loopback port and gives only its port number to the Vite proxy. Open the **Local** URL, usually port 5173 or the next available port. The browser uses relative `/api/contact` URLs. Vite preserves the Host header. To run in separate terminals, use `npm run dev --workspace backend` (port 8787 by default) and `npm run dev --workspace frontend` (proxy target port 8787 by default). To change those defaults, match backend `PORT` to frontend tooling variable `PORTFOLIO_API_PORT`.

## Web

- The six sections introduce Sáng, then follow Style (`#style`), Journey (`#journey`), Projects (`#projects`), Contact (`#connect`) and Send a message (`#message`). The introduction links directly to Style and Projects. The old `#about` bookmark opens it. `#full-stack` still opens Projects.
- Pull a leaf sideways or tap to explore Style. The two sides cover understanding the problem and making the solution easy to use. Drag the background to orbit. Drag along the ribbon or select one of four periods to read nine personal milestones in 2026. The latest pair is at /vi#journey/now.
- In /vi#projects the two cards open OpenStore (/vi#openstore) and Iris (/vi#iris/overview). OpenStore includes a link to the live website. Drag between the two banks or tap both to reach the structure diagram. Inspect the original light strips in Overview or compare the live mesh and shading at /vi#iris/live.
- The case links to /vi#architecture for three technical points, /vi#timeline for four steps in the making of Iris and /vi#share to copy a local view. Localhost links only work on the computer running the server. Press and hold the glass in the technical view to inspect the live mesh.
- Six numbered links provide direct navigation, with a menu on narrower screens. Left and right arrows rotate. Down and up move between the six sections. From project details, Up returns to Projects. Escape or the NQS mark returns home. Tab and Enter operate the links and buttons.
- The URL stores the section and selected subview. For example, /en#iris/structure opens the diagram. Language changes preserve the selection. The orbit and comparison slider stay local.
- Pause switches to still views. The same content is available with reduced motion or without WebGL 2. Visitors can draft and copy a message in memory until reload or close. Email is disabled by default.

### Lời nhắn / Email forwarding

- **Máy cá nhân** — Bản chạy mặc định chỉ cho soạn và sao chép. Để thử gửi, dừng phiên dev đang chạy rồi chạy `npm run dev -- --mode contact-mock`. Mở `/vi#message` hoặc `/en#message` tại địa chỉ **Local**. Dùng dữ liệu giả. Hộp thư thử chỉ giữ 10 tin gần nhất trong bộ nhớ tiến trình, không chuyển email. Dừng phiên thử và chạy `npm run dev` để tắt. Để gửi thật khi chạy ở máy, đặt `RESEND_API_KEY`, `CONTACT_FROM`, `CONTACT_TO` trong `.env` ở gốc repo (không commit) rồi chạy `npm run dev -- --mode contact-live`; lệnh này nạp `.env` và bật Resend, còn `npm run dev` mặc định vẫn tắt gửi.
- **Local testing** — Use the root command above with sample text only. The test mailbox has no read endpoint. Neither dev nor preview can deliver real mail. Run `npm test` for simulated provider acknowledgements, failures and repeated requests. For a real delivery while testing locally, put `RESEND_API_KEY`, `CONTACT_FROM` and `CONTACT_TO` in the repository-root `.env` (never committed) and run `npm run dev -- --mode contact-live`; plain `npm run dev` stays disabled.
- **Production** — `npm run build` creates `frontend/dist` and `backend/dist`. Serve only `frontend/dist` as static files. Route `/vi` and `/en` to `index.html`. Forward `/api/contact` on the same HTTPS origin to the Node listener before any SPA fallback. Never serve the repository root or backend as static content.
- **Node** — Run `npm run start --workspace backend` with backend-only runtime variables. Set `PUBLIC_ORIGIN` to the canonical HTTPS origin without a trailing slash. The API binds to `127.0.0.1` on `PORT` (default 8787). Configure one trusted reverse proxy on the same host to preserve the browser Origin and replace `X-Real-IP` with the actual client IP. Without it, requests share the loopback rate limit.
- **Pages Functions** — Deploy from the repository root with build command `npm run build` and build output directory `frontend/dist`. The root-level `functions/api/contact.ts` is picked up automatically as the `/api/contact` Function; `frontend/public/_routes.json` limits Function invocation to `/api/*`, and Pages' default SPA fallback serves `index.html` for `/vi` and `/en`. Add `CONTACT_MODE=resend`, `CONTACT_FROM`, `CONTACT_TO` and `RESEND_API_KEY` as encrypted Variables and Secrets in the Pages project (never in the repository or with a `VITE_` prefix). The handler uses the platform's client IP header. Step-by-step dashboard instructions (domain, secrets, spam rules, CI/CD): [docs/deploy-cloudflare-pages.md](docs/deploy-cloudflare-pages.md).
- **Khi được duyệt** — Xem các tên biến trong [backend/.env.example](backend/.env.example). Chỉ đặt giá trị thật trong môi trường chạy backend. `CONTACT_TO` là hộp thư nhận đã xác nhận, `CONTACT_FROM` là địa chỉ gửi thuộc tên miền đã xác minh, `RESEND_API_KEY` là khóa chỉ có quyền gửi. Bật bằng `CONTACT_MODE=resend`, tắt bằng `CONTACT_MODE=disabled`. Không đặt bí mật trong thư mục frontend, biến `VITE_*`, tệp mẫu hay Git.
- **Delivery** — GET returns availability only (`ready` or `disabled`) and never names the delivery provider. POST accepts up to 2,000 characters and an optional plain reply address; success returns `accepted`. A successful response means [Resend accepted the email](https://resend.com/docs/api-reference/emails/send-email). Inbox delivery is not guaranteed. Identical retries reuse a [provider idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) for its 24-hour window. This can also suppress intentionally repeated identical messages. Per-process limits default to 3 sends and 12 attempts per minute per client plus a global cap of 30 sends per minute per process; set them with backend-only variables `CONTACT_MAX_SENDS_PER_MINUTE`, `CONTACT_MAX_ATTEMPTS_PER_MINUTE` and `CONTACT_MAX_TOTAL_SENDS_PER_MINUTE`. They reset on restart and do not span replicas. Before public launch, set an edge rate limit for POST requests and disable request-body logging.

### Web assets

The web version uses the `blade`, `lens` and `silhouette` calculations in [master.py](art/iris-v02/master.py). The [GLB](frontend/public/iris/iris-v02.glb) contains Wave (A01–A15), Return (B01–B09) and Witness, with Blender Z mapped to Three.js Y. Each leaf has a 140 × 10 grid. The [radiance atlas](frontend/public/iris/quartz.png) stores one 1024 × 128 strip per leaf with four padding rows on either side, encoded as the square root of linear radiance divided by five. The web shaders approximate the highlights and reflections in real time. The still views are text-free captures of the web scene.

Pointer selection uses raycasts against the moving leaves, with extra tolerance at projected vertices for touch. The guide labels pass pointer events through to the scene. The cards and callouts are also keyboard-accessible links. The wave and timeline positions are computed from each grid's UVs. The world-space geometry, normals and bounds update together during a transition. Both the mirror and the main camera use these surfaces. Rendering settles on demand.

### Checks

    npm run lint
    npm test
    npm run build
    npm run format:check
    npm run preview

## Blender · Iris v02

Open the self-contained scene in Blender 4.5 LTS. The scene opens at frame 62. Use Cycles for rendering.

- Editable scene: [NQS-Iris-v02.blend](art/iris-v02/edition/NQS-Iris-v02.blend)
- Key art: [3840 x 2160 PNG](art/iris-v02/keyart/NQS-Iris-4K.png)
- Opening: [4-second 1080p MP4](art/iris-v02/opening/NQS-Iris-Opening.mp4)
- Scene source: [master.py](art/iris-v02/master.py). The generator uses local Windows fonts; those fonts are not needed to open the scene.
