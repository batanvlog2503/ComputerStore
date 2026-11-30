import dns from 'node:dns';

// Sửa lỗi "querySrv ENOTFOUND _mongodb._tcp.<cluster>.mongodb.net" khi dùng mongodb+srv://
// Một số mạng/router (hay gặp trên Windows) không trả lời được truy vấn DNS loại SRV
// mà MongoDB Atlas cần. Ta ép Node dùng DNS công cộng (Google, Cloudflare) cho các truy vấn đó.
// File này phải được import ĐẦU TIÊN trong main.ts, trước khi Mongoose kết nối.
//
// Đổi bằng biến môi trường DNS_SERVERS (phân tách bằng dấu phẩy), ví dụ: DNS_SERVERS=8.8.8.8,1.1.1.1
// Đặt DNS_SERVERS=system để dùng DNS mặc định của máy.

// Nạp .env sớm để đọc được DNS_SERVERS (ConfigModule chỉ nạp sau khi import AppModule)
try {
  process.loadEnvFile();
} catch {
  // không có file .env thì bỏ qua
}

const value = process.env.DNS_SERVERS?.trim() || '8.8.8.8,1.1.1.1';

if (value !== 'system') {
  dns.setServers(value.split(',').map((s) => s.trim()).filter(Boolean));
}
