// MongoDB trả code 11000 khi vi phạm unique index (giống ER_DUP_ENTRY của MySQL)
export function isDuplicateError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: number }).code === 11000
  );
}
