import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import { CategoriesAdminController } from './categories-admin.controller.js';
import { CategoriesController } from './categories.controller.js';
import { CategoriesService } from './categories.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.Category])],
  controllers: [CategoriesController, CategoriesAdminController],
  providers: [CategoriesService],
})
export class CategoriesModule {}
