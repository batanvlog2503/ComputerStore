// Đọc page/limit từ query string, có giá trị mặc định và chặn số âm
export function getPagination(
  query: Record<string, any>,
  defaultLimit = 10,
  maxLimit?: number,
) {
  const page = Math.max(Number(query.page) || 1, 1);
  let limit = Math.max(Number(query.limit) || defaultLimit, 1);
  if (maxLimit) limit = Math.min(limit, maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}
