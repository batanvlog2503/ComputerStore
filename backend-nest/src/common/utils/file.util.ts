import { existsSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { PUBLIC_DIR } from '../upload/image-upload.options.js';

// Xoá file ảnh theo đường dẫn lưu trong DB, vd "/brand/abc.jpg".
// Không ném lỗi nếu file không tồn tại.
export async function removePublicFile(relativeUrl?: string | null) {
  if (!relativeUrl) return;
  const filePath = join(PUBLIC_DIR, relativeUrl);
  if (existsSync(filePath)) {
    await unlink(filePath).catch(() => undefined);
  }
}
