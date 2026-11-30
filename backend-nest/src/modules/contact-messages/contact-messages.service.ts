import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ContactMessage } from '../../schemas/contact-message.schema.js';
import { CreateContactMessageDto } from './dto/contact-message.dto.js';
import { ContactStatus } from './enums/contact-message.enum.js';

@Injectable()
export class ContactMessagesService {
  constructor(
    @InjectModel(ContactMessage.name)
    private readonly contactModel: Model<ContactMessage>,
  ) {}

  create(userId: Types.ObjectId | null, dto: CreateContactMessageDto) {
    return this.contactModel.create({
      user_id: userId,
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone?.trim() || null,
      message: dto.message.trim(),
    });
  }

  findAll() {
    return this.contactModel
      .find()
      .populate('user_id', 'username email phone')
      .sort({ created_at: -1 });
  }

  async findById(id: string) {
    const msg = await this.contactModel
      .findById(id)
      .populate('user_id', 'username email phone');
    if (!msg) throw new NotFoundException('Không tìm thấy tin nhắn liên hệ');
    return msg;
  }

  // resolved => ghi lại thời điểm xử lý xong
  async updateStatus(id: string, status: ContactStatus) {
    const msg = await this.contactModel.findByIdAndUpdate(
      id,
      {
        status,
        replied_at: status === ContactStatus.RESOLVED ? new Date() : null,
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!msg) throw new NotFoundException('Không tìm thấy tin nhắn liên hệ');
    return msg;
  }

  async delete(id: string) {
    const msg = await this.contactModel.findByIdAndDelete(id);
    if (!msg) throw new NotFoundException('Không tìm thấy tin nhắn liên hệ');
  }
}
