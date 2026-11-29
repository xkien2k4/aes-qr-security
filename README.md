# AES QR SECURITY — Giải mã thông điệp qua mã QR bằng AES

Ứng dụng web cho phép mã hóa thông điệp văn bản bằng thuật toán **AES-256-GCM** kết hợp dẫn xuất khóa **PBKDF2-HMAC-SHA256**, đóng gói dữ liệu theo phiên bản thành **mã QR**, và giải mã thông qua **camera trực tiếp** hoặc **tải ảnh QR (PNG/JPG)**.

Toàn bộ quá trình mật mã được xử lý **100% trên trình duyệt** bằng **Web Crypto API** (`window.crypto.subtle`). Không gửi thông điệp gốc, mật khẩu bí mật hay khóa AES lên bất kỳ máy chủ nào.

---

## Kiến trúc thư mục

```text
src/
├── crypto/
│   ├── constants.ts        # Hằng số mật mã (AES-256-GCM, Salt 128-bit, IV 96-bit, PBKDF2)
│   ├── encoding.ts         # Chuyển đổi UTF-8 / Base64 / Hex và kiểm tra cấu trúc payload
│   ├── keyDerivation.ts    # Dẫn xuất khóa AES-256 bằng PBKDF2-HMAC-SHA256 & sinh CSPRNG
│   ├── aesEncrypt.ts       # Module mã hóa AES-256-GCM độc lập
│   └── aesDecrypt.ts       # Module giải mã & xác thực GCM Authentication Tag độc lập
├── qr/
│   ├── qrGenerator.ts      # Module tạo ảnh QR PNG và tải xuống
│   └── qrScanner.ts        # Module quét QR bằng camera (html5-qrcode) & đọc ảnh PNG/JPG (jsQR)
├── storage/
│   └── historyStorage.ts   # Lưu lịch sử thao tác trên LocalStorage (không lưu mật khẩu/thông điệp)
├── testing/
│   └── cryptoTestSuite.ts  # Bộ kiểm thử tự động 10 trường hợp mật mã và QR thực tế
├── utils/
│   └── passwordStrength.ts # Đánh giá độ mạnh mật khẩu
├── types/
│   └── crypto.ts           # Định nghĩa kiểu dữ liệu TypeScript
└── components/             # Giao diện React + Tailwind CSS (Hero, Encrypt, Decrypt, Pipeline, History, Guide, TestSuite)
```

---

## Tiêu chuẩn bảo mật áp dụng

- **Thuật toán mã hóa xác thực (AEAD)**: `AES-256-GCM` với thẻ xác thực **GCM Authentication Tag 128-bit**.
- **Dẫn xuất khóa (KDF)**: `PBKDF2-HMAC-SHA256` với số vòng lặp cấu hình được (`100.000`, `250.000` hoặc `600.000` vòng). Không bao giờ dùng mật khẩu trực tiếp làm khóa AES.
- **Tính ngẫu nhiên mật mã (CSPRNG)**: Mỗi lần mã hóa sinh mới hoàn toàn **Salt 128-bit (16 byte)** và **IV 96-bit (12 byte)** bằng `crypto.getRandomValues`.
- **Định dạng gói dữ liệu có phiên bản (`v: 1`)**:
  ```json
  {
    "v": 1,
    "alg": "AES-256-GCM",
    "kdf": "PBKDF2-SHA256",
    "iter": 250000,
    "salt": "<base64-128bit>",
    "iv": "<base64-96bit>",
    "ct": "<base64-ciphertext+gcm-tag>"
  }
  ```
- **Chính sách không lưu bí mật**: LocalStorage chỉ lưu tên gợi nhớ, thời gian, thuật toán và trạng thái thành công/thất bại. Mật khẩu, khóa dẫn xuất và nội dung thông điệp không bao giờ được lưu trữ.

---

## Cài đặt và chạy dự án

### Yêu cầu hệ thống
- Node.js phiên bản `>= 18`
- Trình duyệt hiện đại hỗ trợ Web Crypto API (Chrome, Edge, Firefox, Safari)
- Kết nối `HTTPS` hoặc `localhost` để sử dụng tính năng quét QR bằng camera

### Các lệnh triển khai

```bash
# 1. Cài đặt các gói phụ thuộc
npm install

# 2. Chạy môi trường phát triển (cổng 3000)
npm run dev

# 3. Kiểm tra kiểu TypeScript / Lint
npm run lint

# 4. Biên dịch bản phát hành Production
npm run build
```

---

## Kiểm thử (10 trường hợp)

Mục **Kiểm thử hệ thống** ngay trên giao diện website cho phép chạy trực tiếp toàn bộ 10 bài kiểm thử thực tế với Web Crypto API và bộ giải mã ảnh QR PNG:

1. Mã hóa thông điệp thông thường.
2. Giải mã QR bằng đúng mật khẩu.
3. Giải mã QR bằng mật khẩu sai (từ chối đúng chuẩn).
4. QR chứa dữ liệu không hợp lệ.
5. Dữ liệu QR bị thay đổi 1 bit (GCM Tag phát hiện sửa đổi).
6. Thông điệp có dấu tiếng Việt UTF-8.
7. Thông điệp dài (> 1.000 ký tự).
8. Tạo ảnh QR PNG và đọc ngược từ ảnh (mô phỏng tải ảnh từ máy tính).
9. Kiểm tra sẵn sàng API quét camera điện thoại/máy tính.
10. Kiểm tra hai lần mã hóa cùng thông điệp sinh Salt, IV và Ciphertext khác nhau.
