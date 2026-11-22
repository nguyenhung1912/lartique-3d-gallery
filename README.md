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
| `GET` | `/api/health` | Kiểm tra trạng thái hoạt động của server |
| `GET` | `/api/prints` | Lấy danh sách tranh (hỗ trợ `search`, `artist`, `minPrice`, `maxPrice`) |
| `GET` | `/api/prints/:id` | Lấy chi tiết tác phẩm theo ID |
| `GET` | `/api/prints/options` | Lấy danh sách tùy chọn khung, giấy, kích thước, chính sách |
| `GET` | `/api/currencies` | Lấy danh sách tiền tệ và tỷ giá hối đoái |
| `POST` | `/api/orders/calculate` | Gửi danh sách giỏ hàng để server tính toán chính xác tổng tiền, phí ship, thuế |
