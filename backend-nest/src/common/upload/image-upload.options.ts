import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { existsSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { diskStorage } from 'multer';

// Thư mục ảnh tĩnh. Mặc định dùng CHUNG thư mục public của backend Express
// (../backend/src/public) để 2 backend thấy cùng một bộ ảnh, không phải copy.
export const PUBLIC_DIR = process.env.PUBLIC_DIR
  ? join(process.cwd(), process.env.PUBLIC_DIR)
  : join(process.cwd(), '..', 'backend', 'src', 'public');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/jpg'];

// folder: 'product' | 'brand'
// naming: cách đặt tên file giống hệt route Express tương ứng
export function imageUploadOptions(
  folder: 'product' | 'brand',
  naming: (file: Express.Multer.File) => string,
): MulterOptions {
  return {
    storage: diskStorage({
      destination: (_req, _file, cb) => {
        const dir = join(PUBLIC_DIR, folder);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => cb(null, naming(file)),
    }),
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
      else cb(new BadRequestException('Chỉ cho phép upload file ảnh'), false);
    },
  };
}

// product-1788757640509-266555840.jpg  (route /admin/products/...)
export const randomProductName = (file: Express.Multer.File) =>
  `product-${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;

// product1786002631432-asus-2.jpg  (route /product-image/...)
export const originalProductName = (file: Express.Multer.File) =>
  `product${Date.now()}-${file.originalname}`;

// brand1785947476726-lg.jpg
export const brandName = (file: Express.Multer.File) =>
  `brand${Date.now()}-${file.originalname}`;
