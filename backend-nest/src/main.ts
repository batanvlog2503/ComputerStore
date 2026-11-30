import './dns.config.js'; // phải đứng đầu: cấu hình DNS trước khi kết nối MongoDB
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { PUBLIC_DIR } from './common/upload/image-upload.options.js';
import { AllExceptionsFilter } from './exceptions/http-exception.filter.js';
import { ValidationPipe } from './pipes/validation.pipe.js';

// Tương đương src/index.js của Express
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Log mọi request: METHOD url status thời gian (kể cả khi bị guard chặn)
  const httpLogger = new Logger('HTTP');
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      httpLogger.log(
        `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`,
      );
    });
    next();
  });

  app.useGlobalPipes(new ValidationPipe()); // = express-validator, nhưng khai báo bằng DTO
  app.useGlobalFilters(new AllExceptionsFilter()); // = middleware errorHandler

  // FE gọi từ domain khác (Vite :5173, Vercel...). Không đặt FRONTEND_URL => cho phép mọi origin như cũ.
  app.enableCors({
    origin: process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.split(',')
      : true,
  });

  // = app.use(express.static("public")): ảnh phục vụ ở /product/..., /brand/...
  app.useStaticAssets(PUBLIC_DIR);

  const port = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(
    `PC Store API (NestJS) chạy tại http://localhost:${port}`,
    'Bootstrap',
  );
  Logger.log(`Thư mục ảnh tĩnh: ${PUBLIC_DIR}`, 'Bootstrap');
}
await bootstrap();
