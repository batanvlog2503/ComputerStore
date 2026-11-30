// Escape ký tự đặc biệt trước khi đưa chuỗi người dùng nhập vào $regex
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Điều kiện tìm kiếm không phân biệt hoa thường
export function iRegex(value: string) {
  return { $regex: escapeRegex(value), $options: 'i' };
}
