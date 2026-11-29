import { useState } from 'react';
import { BookOpen, ChevronDown, Cpu, KeyRound, Lock, QrCode, ShieldCheck } from 'lucide-react';

interface GuideTopic {
  id: string;
  number: string;
  title: string;
  summary: string;
  paragraphs: string[];
  bullets?: string[];
}

const GUIDE_TOPICS: GuideTopic[] = [
  {
    id: 'aes-la-gi',
    number: '01.',
    title: 'AES là gì?',
    summary: 'Tiêu chuẩn mã hóa đối xứng tiên tiến (Advanced Encryption Standard) do NIST ban hành.',
    paragraphs: [
      'AES (Advanced Encryption Standard) là thuật toán mã hóa khối đối xứng phổ biến và đáng tin cậy nhất hiện nay trên toàn cầu, được các tổ chức tài chính, chính phủ và giao thức HTTPS/TLS sử dụng để bảo vệ dữ liệu nhạy cảm.',
      'Trong hệ thống AES QR SECURITY, chúng tôi bắt buộc sử dụng độ dài khóa cao nhất là 256-bit (AES-256), cung cấp 2^256 tổ hợp khóa khả dĩ — vượt xa khả năng phá giải vét cạn của siêu máy tính hiện đại.',
    ],
  },
  {
    id: 'aes-256-gcm',
    number: '02.',
    title: 'AES-256-GCM hoạt động như thế nào?',
    summary: 'Chế độ Galois/Counter Mode kết hợp mã hóa tốc độ cao và xác thực tính toàn vẹn (AEAD).',
    paragraphs: [
      'Khác với các chế độ cũ như AES-ECB hay AES-CBC chỉ có khả năng che giấu dữ liệu, AES-256-GCM là thuật toán Mã hóa Xác thực (Authenticated Encryption with Associated Data — AEAD).',
      'Khi mã hóa, AES-GCM sử dụng bộ đếm (Counter Mode) kết hợp với vector khởi tạo IV 96-bit để biến đổi thông điệp thành bản mã (Ciphertext), đồng thời tính toán một Thẻ Xác Thực (GCM Authentication Tag) dài 128-bit dựa trên phép nhân trường Galois.',
    ],
    bullets: [
      'Mỗi lần mã hóa bắt buộc sinh mới Salt (>= 128-bit) và IV (96-bit) bằng bộ sinh số ngẫu nhiên mật mã CSPRNG.',
      'Mật khẩu của người dùng đi qua PBKDF2-HMAC-SHA256 để dẫn xuất thành khóa AES 256-bit, tuyệt đối không dùng mật khẩu trực tiếp làm khóa.',
      'Bất kỳ sự thay đổi nào dù chỉ 1 bit trong bản mã hoặc IV đều làm thẻ xác thực GCM không khớp và bị từ chối giải mã ngay lập tức.',
    ],
  },
  {
    id: 'qr-code',
    number: '03.',
    title: 'QR Code là gì?',
    summary: 'Mã vạch ma trận hai chiều (Quick Response) có khả năng lưu dữ liệu mật mã và tự sửa lỗi.',
    paragraphs: [
      'QR Code là mã ma trận 2D chứa dữ liệu dạng nhị phân hoặc văn bản có thể quét tức thì bằng camera điện thoại hay ảnh chụp màn hình. Nhờ thuật toán sửa lỗi Reed-Solomon tích hợp, mã QR vẫn đọc chính xác ngay cả khi bề mặt bị mờ nhẹ hoặc trầy xước một phần.',
      'Ứng dụng đóng gói phiên bản định dạng (v: 1), tên thuật toán, số vòng lặp PBKDF2, Salt, IV và Ciphertext thành chuỗi JSON gọn nhẹ để nhúng vào mã QR độ tương phản cao, sẵn sàng lưu dạng PNG hoặc in ấn.',
    ],
  },
  {
    id: 'quy-trinh',
    number: '04.',
    title: 'Quy trình mã hóa và giải mã chuẩn',
    summary: 'Chu trình khép kín 100% trên trình duyệt, không truyền tải bí mật qua mạng.',
    paragraphs: [
      'Ở chiều gửi (Mã hóa): Người dùng nhập thông điệp và mật khẩu bí mật → Trình duyệt tạo Salt 128-bit & IV 96-bit ngẫu nhiên → PBKDF2-HMAC-SHA256 dẫn xuất khóa AES-256 → AES-256-GCM mã hóa kèm Tag 128-bit → Đóng gói JSON có phiên bản → Sinh ảnh QR Code.',
      'Ở chiều nhận (Giải mã): Người nhận quét QR bằng camera hoặc tải ảnh PNG/JPG → Hệ thống xác minh cấu trúc gói tin → Người nhận nhập mật khẩu → Tái tạo khóa AES-256 bằng Salt lưu trong QR → AES-256-GCM giải mã đồng thời xác thực Tag → Hiển thị thông điệp gốc khi toàn vẹn 100%.',
    ],
  },
  {
    id: 'phan-biet',
    number: '05.',
    title: 'Phân biệt Mã hóa, Giải mã và Xác thực dữ liệu',
    summary: 'Ba trụ cột bảo mật đảm bảo tính bí mật (Confidentiality) và tính toàn vẹn (Integrity).',
    paragraphs: [
      'Nhiều người thường nhầm lẫn giữa mã hóa và xác thực. Trong mật mã học hiện đại, một hệ thống an toàn phải đáp ứng đủ cả ba vai trò riêng biệt:',
    ],
    bullets: [
      'Mã hóa (Encryption): Biến đổi thông điệp rõ (Plaintext) thành dữ liệu vô nghĩa (Ciphertext) để người không có khóa bí mật không thể đọc hiểu — đảm bảo Tính bí mật.',
      'Giải mã (Decryption): Quá trình ngược lại sử dụng đúng khóa bí mật và thông số (Salt, IV) để khôi phục thông điệp ban đầu.',
      'Xác thực dữ liệu (Authentication / Integrity): Kiểm tra bằng GCM Authentication Tag 128-bit nhằm chứng minh dữ liệu chưa bị kẻ gian chỉnh sửa, giả mạo và mật khẩu nhập vào là chính xác tuyệt đối trước khi trả về nội dung.',
    ],
  },
  {
    id: 'luu-y-bao-mat',
    number: '06.',
    title: 'Các lưu ý bảo mật khi sử dụng thực tế',
    summary: 'Nguyên tắc vận hành an toàn giúp bảo vệ thông điệp trước nguy cơ rò rỉ khóa.',
    paragraphs: [
      'Độ an toàn của mã hóa đối xứng phụ thuộc trực tiếp vào độ mạnh và cách bạn trao đổi mật khẩu bí mật với người nhận.',
    ],
    bullets: [
      'Đặt mật khẩu mạnh tối thiểu 12 ký tự gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt; tránh dùng ngày sinh hay tên riêng.',
      'Truyền ảnh mã QR và mật khẩu bí mật qua hai kênh tách biệt (ví dụ: gửi ảnh QR qua email, báo mật khẩu qua tin nhắn mã hóa đầu cuối hoặc đọc trực tiếp).',
      'Nếu quên mật khẩu bí mật, không ai kể cả nhà phát triển có thể khôi phục thông điệp gốc vì hệ thống không lưu mật khẩu hay bản sao trên máy chủ.',
      'Với thông tin tối mật, chọn mức 600.000 vòng PBKDF2-SHA256 để tăng tối đa chi phí tấn công brute-force.',
    ],
  },
];

const TECH_STACK = [
  {
    name: 'Web Crypto API',
    role: 'Lõi mật mã chuẩn W3C tích hợp sẵn trong trình duyệt (window.crypto.subtle), tận dụng tăng tốc phần cứng AES-NI.',
    icon: ShieldCheck,
  },
  {
    name: 'AES-256-GCM (AEAD)',
    role: 'Mã hóa đối xứng 256-bit kết hợp thẻ xác thực toàn vẹn 128-bit và IV 96-bit theo chuẩn NIST SP 800-38D.',
    icon: Lock,
  },
  {
    name: 'PBKDF2-HMAC-SHA256',
    role: 'Dẫn xuất khóa mật mã từ mật khẩu người dùng và Salt ngẫu nhiên 128-bit với số vòng lặp tùy chỉnh.',
    icon: KeyRound,
  },
  {
    name: 'QR Engine (qrcode + html5-qrcode + jsQR)',
    role: 'Tạo ảnh QR PNG độ nét cao, hỗ trợ quét trực tiếp qua camera WebRTC và giải mã ảnh tải lên đa luồng.',
    icon: QrCode,
  },
  {
    name: 'Kiến trúc Zero-Server',
    role: 'Không có API gửi thông điệp lên máy chủ; lịch sử trên LocalStorage chỉ lưu siêu dữ liệu không nhạy cảm.',
    icon: Cpu,
  },
];

export function GuideSection() {
  const [openTopicId, setOpenTopicId] = useState<string>(GUIDE_TOPICS[0].id);

  return (
    <section id="huong-dan" className="border-b border-slate-800/80 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left: Guide Accordion (6 Required Topics) */}
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 text-sm font-medium text-blue-400">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Hướng dẫn sử dụng & Kiến thức mật mã</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hiểu rõ cơ chế bảo vệ của AES-256-GCM & QR Code
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              Tài liệu chuẩn hóa giải thích từng thành phần mật mã được triển khai thực tế trong hệ
              thống.
            </p>

            <div className="mt-6 divide-y divide-slate-800/80 overflow-hidden rounded-xl border border-slate-800 bg-[#0B1224]">
              {GUIDE_TOPICS.map((topic) => {
                const isOpen = openTopicId === topic.id;
                return (
                  <div key={topic.id}>
                    <button
                      type="button"
                      onClick={() => setOpenTopicId(isOpen ? '' : topic.id)}
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-800/35"
                    >
                      <div>
                        <h3 className="text-sm font-semibold text-white sm:text-base">
                          <span className="mr-2 font-mono text-blue-400">{topic.number}</span>
                          {topic.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">{topic.summary}</p>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-blue-400' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-800/70 bg-[#060B18]/60 px-5 py-4 text-sm leading-relaxed text-slate-300">
                        <div className="space-y-3">
                          {topic.paragraphs.map((text) => (
                            <p key={text}>{text}</p>
                          ))}
                        </div>
                        {topic.bullets && (
                          <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                            {topic.bullets.map((bullet) => (
                              <li key={bullet}>{bullet}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Technology Stack & Format Schema Specification */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-indigo-400">Thông tin công nghệ</p>
            <h3 className="mt-2 text-xl font-bold tracking-tight text-white">
              Nền tảng & Tiêu chuẩn kỹ thuật
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Hệ thống sử dụng hoàn toàn thư viện mật mã tiêu chuẩn công nghiệp, không dùng thuật
              toán mã hóa tự chế.
            </p>

            <div className="mt-6 space-y-3">
              {TECH_STACK.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.name}
                    className="rounded-xl border border-slate-800 bg-[#0B1224] p-4"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                      <h4 className="text-sm font-semibold text-white">{item.name}</h4>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.role}</p>
                  </div>
                );
              })}
            </div>

            {/* Versioned Payload Schema Box */}
            <div className="mt-5 rounded-xl border border-slate-800 bg-[#0B1224] p-4">
              <p className="text-xs font-semibold text-slate-200">
                Cấu trúc gói dữ liệu QR (Phiên bản v1)
              </p>
              <pre className="mt-2.5 overflow-x-auto rounded-lg bg-[#060B18] p-3 font-mono text-[11px] leading-relaxed text-blue-200">
{`{
  "v": 1,
  "alg": "AES-256-GCM",
  "kdf": "PBKDF2-SHA256",
  "iter": 250000,
  "salt": "<Base64 128-bit CSPRNG>",
  "iv": "<Base64 96-bit CSPRNG>",
  "ct": "<Base64 Ciphertext + 128-bit GCM Tag>"
}`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
