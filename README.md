# Ticket Booking & Flash Sale System (NestJS)

Hệ thống Backend đặt vé sự kiện với khả năng xử lý đồng thời cao (chống overselling), tự động thu hồi vé quá hạn thanh toán và xác thực webhook an toàn.

## Tech Stack
- **Framework:** NestJS (TypeScript, ESM)
- **Database & ORM:** PostgreSQL + Prisma
- **Cache & Queue:** Redis + BullMQ
- **Security:** JWT (Access + Refresh Token Rotation on Redis), RBAC Guards, Helmet, Rate Limiting (`@nestjs/throttler`)
- **Docs & Testing:** Swagger (OpenAPI), Vitest + Supertest
- **Infra:** Docker & Docker Compose

## Điểm nổi bật về kỹ thuật (Technical Highlights)
1. **Chống Race Condition / Overselling:** Sử dụng PostgreSQL Transaction kết hợp Pessimistic Locking (`SELECT ... FOR UPDATE OF tt`) và sắp xếp thứ tự lock để chống Deadlock khi đặt nhiều hạng vé.
2. **Tự động nhả vé quá hạn:** Sử dụng BullMQ Delayed Jobs để tự động chuyển đơn `PENDING` -> `EXPIRED` và hoàn trả tồn kho sau 15 phút.
3. **Payment Webhook Idempotency:** Xác thực chữ ký webhook, khóa dòng `Order` để đảm bảo webhook gọi trùng nhiều lần không phát hành trùng vé.
4. **Redis Cache-Aside:** Cache danh sách & chi tiết sự kiện kết hợp `SCAN` (`scanStream`) để xóa cache an toàn không block Redis.

## Chạy nhanh bằng Docker
```bash
docker compose up -d --build
```
Truy cập Swagger UI tại: `http://localhost:3001/api/docs`

## Chạy E2E Concurrency Test (20 concurrent requests)
```bash
yarn test:e2e test/orders-concurrency.e2e-spec.ts
```