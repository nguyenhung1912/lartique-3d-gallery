# Zestwell — 3D Curved Art Gallery & Shop

Dự án triển lãm tranh nghệ thuật 3D uốn cong (Curved 3D Gallery) và cửa hàng bán tranh in gouache, được xây dựng theo kiến trúc phân tách rõ ràng giữa **Frontend (React 19, Three.js, Vite 8, Tailwind CSS)** và **Backend (ExpressJS, TypeScript)**.

---

## 🏛️ Cấu trúc dự án (Monorepo)

```text
zestwell-3d-gallery/
├── backend/                             # ExpressJS REST API server (TypeScript)
│   ├── src/
│   │   ├── config/                      # Cấu hình môi trường & hằng số nghiệp vụ
│   │   ├── controllers/                 # Tầng điều khiển HTTP request / response (SRP)
│   │   ├── services/                    # Tầng nghiệp vụ thuần túy (Business Logic)
│   │   ├── routes/                      # Định tuyến RESTful API
│   │   ├── middleware/                  # Error handling, 404, request logger
│   │   ├── data/                        # Catalog tranh & cấu hình data
│   │   ├── types/                       # Backend TypeScript interfaces & DTOs
│   │   ├── app.ts                       # Cấu hình Express app
│   │   └── index.ts                     # Entry point khởi chạy server (port 5000)
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                            # React 19 + Three.js + Vite 8
│   ├── src/
│   │   ├── api/                         # API Client gọi backend qua Vite proxy (/api)
│   │   ├── components/                  # Domain components (layout, gallery, print, bag, modals, common)
│   │   ├── context/                     # ShopContext (giỏ hàng, tiền tệ) & GalleryContext (điều hướng)
│   │   ├── hooks/                       # useShop, useGallery, useGalleryScene, useFlyTransition, usePrints
│   │   ├── scene/                       # Three.js 3D Curved Gallery Engine
│   │   ├── types/                       # Frontend TypeScript types
│   │   ├── utils/                       # galleryMath & math tests
│   │   ├── App.tsx                      # App orchestrator tinh gọn (< 200 dòng, không God Component)
│   │   └── main.tsx
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts                   # Proxy /api -> http://localhost:5000
│
├── package.json                         # Root Monorepo scripts (workspaces)
└── README.md
```

---

## 🚀 Hướng dẫn khởi chạy

### 1. Cài đặt thư viện (nếu clone mới)
```powershell
npm install --legacy-peer-deps
```

### 2. Khởi chạy môi trường phát triển (Dev)
Chạy đồng thời cả **Frontend (port 3000)** và **Backend (port 5000)** trong một lệnh duy nhất:
```powershell
npm run dev
```

Hoặc chạy riêng lẻ từng phần:
- Chỉ chạy Frontend: `npm run dev:fe` (truy cập tại `http://localhost:3000`)
- Chỉ chạy Backend: `npm run dev:be` (truy cập tại `http://localhost:5000`)

---

## 🛠️ Các lệnh quản trị khác

- **Kiểm tra biên dịch & đóng gói (Build)**:
  ```powershell
  npm run build        # Build cả FE và BE
  npm run build:fe     # Chỉ build FE
  npm run build:be     # Chỉ build BE
  ```

- **Kiểm tra kiểu dữ liệu (TypeScript Lint)**:
  ```powershell
  npm run lint
  ```

- **Chạy Unit Tests**:
  ```powershell
  npm run test         # Chạy cả 12 unit tests (9 FE + 3 BE)
  npm run test:fe      # Chạy test FE (galleryMath)
  npm run test:be      # Chạy test BE (orderService, currencyService, printService)
  ```

---

## 📡 Danh sách Backend REST API

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/health` | Kiểm tra trạng thái hoạt động của server & kết nối Neon PostgreSQL |
| `POST` | `/api/auth/register` | Đăng ký tài khoản nhà sưu tầm (JWT + scrypt) |
| `POST` | `/api/auth/login` | Đăng nhập và nhận JWT token |
| `GET` | `/api/auth/me` | Lấy thông tin hồ sơ & danh sách tranh đã lưu |
| `PATCH` | `/api/auth/me` | Cập nhật họ tên, số điện thoại, địa chỉ mặc định |
| `POST` | `/api/auth/saved-prints/sync` | Đồng bộ danh sách tranh đã lưu từ trình duyệt lên tài khoản |
| `GET` | `/api/prints` | Lấy danh sách tranh (hỗ trợ `search`, `artist`, `minPrice`, `maxPrice`) |
| `GET` | `/api/prints/:id` | Lấy chi tiết tác phẩm theo ID |
| `GET` | `/api/prints/options` | Lấy danh sách tùy chọn khung, giấy, kích thước, chính sách |
| `GET` | `/api/currencies` | Lấy danh sách tiền tệ và tỷ giá hối đoái |
| `POST` | `/api/orders/calculate` | Gửi danh sách giỏ hàng để server tính toán chính xác tổng tiền, phí ship, thuế |
| `POST` | `/api/orders` | Tạo đơn hàng mới (gắn `userId` nếu đăng nhập), trừ tồn kho & gửi email |
| `GET` | `/api/orders/my` | Lấy lịch sử đơn hàng của tài khoản đang đăng nhập |
| `GET` | `/api/orders/:orderCode` | Tra cứu chi tiết và trạng thái đơn hàng theo mã `ZW-...` |
| `POST` | `/api/orders/:orderCode/confirm-payment` | Xác nhận thanh toán Sandbox (VietQR) và cập nhật trạng thái đơn |
| `POST` | `/api/subscribers` | Đăng ký email nhận bản tin sưu tầm (lưu vào Neon PostgreSQL) |

---

## ☁️ Hướng dẫn Deploy (Render + Vercel)

### 1. Deploy Backend lên Render
Dự án đã có sẵn file [render.yaml](./render.yaml) (Blueprint). Bạn có thể chọn **New → Blueprint** trên Render hoặc tạo thủ công **Web Service** với cấu hình:
- **Root Directory:** `backend`
- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm run start`
- **Health Check Path:** `/api/health`
- **Environment Variables:**
  - `NODE_ENV` = `production`
  - `CORS_ORIGIN` = `https://<ten-project>.vercel.app,https://*.vercel.app` *(không cần dấu `/` ở cuối)*

### 2. Deploy Frontend lên Vercel
Tạo project mới từ repo trên Vercel với cấu hình:
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite` (đã cấu hình sẵn trong [frontend/vercel.json](./frontend/vercel.json))
- **Environment Variables:**
  - `VITE_API_URL` = `https://<ten-backend>.onrender.com/api`

### 3. Giữ Backend Render Free luôn thức khi demo
Render gói Free sẽ tự tạm ngủ sau 15 phút không có request. Bạn có thể tạo lịch ping miễn phí trên **UptimeRobot** hoặc **cron-job.org** gọi `GET https://<ten-backend>.onrender.com/api/health` mỗi **10–14 phút**.
