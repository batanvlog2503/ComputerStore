import slugifyModule from 'slugify';

// slugify là CommonJS, khi import từ ESM có thể nằm ở .default
const slugify = ((slugifyModule as any).default ?? slugifyModule) as (
  value: string,
  options?: Record<string, unknown>,
) => string;

export function toSlug(name: string): string {
  return slugify(name, { lower: true, strict: true, locale: 'vi', trim: true });
}

// Sinh slug không trùng: "asus-tuf", "asus-tuf-1", "asus-tuf-2"...
// exists(slug) trả về _id của bản ghi đang dùng slug đó (hoặc null)
export async function generateUniqueSlug(
  name: string,
  exists: (slug: string) => Promise<{ _id: unknown } | null>,
  excludeId?: string,
): Promise<string> {
  const baseSlug = toSlug(name);
  let slug = baseSlug;
  let counter = 1;
  while (true) {
    const found = await exists(slug);
    if (!found || (excludeId && String(found._id) === String(excludeId))) {
      return slug;
    }
    slug = `${baseSlug}-${counter++}`;
  }
}
