import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Address } from '../../schemas/address.schema.js';
import { CreateAddressDto } from './dto/create-address.dto.js';

const MAX_ADDRESSES = 5;

// Sổ địa chỉ: mỗi user tối đa 5 địa chỉ, luôn có đúng 1 địa chỉ mặc định
@Injectable()
export class AddressesService {
  constructor(
    @InjectModel(Address.name) private readonly addressModel: Model<Address>,
  ) {}

  findMyAddresses(userId: string) {
    return this.addressModel.find({ user_id: userId });
  }

  async addAddress(userId: string, dto: CreateAddressDto) {
    const count = await this.addressModel.countDocuments({ user_id: userId });
    if (count >= MAX_ADDRESSES) {
      throw new BadRequestException('You can only add up to 5 addresses');
    }
    // tích "mặc định" hoặc đây là địa chỉ đầu tiên => thành mặc định
    const shouldBeDefault = dto.is_default === true || count === 0;
    if (shouldBeDefault) {
      await this.addressModel.updateMany(
        { user_id: userId },
        { is_default: false },
      );
    }
    const { receiver_name, phone, province, district, ward, detail } = dto;
    return this.addressModel.create({
      receiver_name,
      phone,
      province,
      district,
      ward,
      detail,
      user_id: userId,
      is_default: shouldBeDefault,
    });
  }

  async setDefaultAddress(userId: string, addressId: string) {
    await this.findOwned(userId, addressId);
    await this.addressModel.updateMany(
      { user_id: userId },
      { is_default: false },
    );
    return this.addressModel.findOneAndUpdate(
      { _id: addressId, user_id: userId },
      { is_default: true },
      { returnDocument: 'after' },
    );
  }

  async deleteAddress(userId: string, addressId: string) {
    const address = await this.findOwned(userId, addressId, 'delete');

    const count = await this.addressModel.countDocuments({ user_id: userId });
    if (count <= 1) {
      throw new BadRequestException(
        "You must have at least one address, you can't delete this address !",
      );
    }

    await this.addressModel.findByIdAndDelete(addressId);

    // xoá địa chỉ mặc định => địa chỉ tạo sớm nhất còn lại thành mặc định
    if (address.is_default) {
      const first = await this.addressModel
        .findOne({ user_id: userId })
        .sort({ created_at: 1 });
      if (first) {
        await this.addressModel.updateOne(
          { _id: first._id },
          { is_default: true },
        );
      }
    }
    return 'Delete address successfully';
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: CreateAddressDto,
  ) {
    await this.findOwned(userId, addressId, 'update');
    if (dto.is_default) {
      await this.addressModel.updateMany(
        { user_id: userId },
        { is_default: false },
      );
    }
    // chỉ lấy các field cho phép sửa (FE có thể gửi kèm _id, user_id...)
    const {
      receiver_name,
      phone,
      province,
      district,
      ward,
      detail,
      is_default,
    } = dto;
    const data = {
      receiver_name,
      phone,
      province,
      district,
      ward,
      detail,
      is_default,
    };
    return this.addressModel.findByIdAndUpdate(addressId, data, {
      returnDocument: 'after',
      runValidators: true,
    });
  }

  // Tìm địa chỉ và kiểm tra có đúng của user đang đăng nhập không
  private async findOwned(
    userId: string,
    addressId: string,
    action?: 'delete' | 'update',
  ) {
    const address = await this.addressModel.findById(addressId);
    if (!address) throw new NotFoundException('Address not found');
    if (String(address.user_id) !== String(userId)) {
      throw action
        ? new ForbiddenException(
            `You are not authorized to ${action} this address`,
          )
        : new NotFoundException('Address not found');
    }
    return address;
  }
}
