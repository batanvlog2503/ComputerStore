import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { User } from '../../schemas/user.schema.js';
import { iRegex } from '../../common/utils/regex.util.js';
import { getPagination } from '../../common/utils/query.util.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { AdminCreateUserDto } from './dto/admin-create-user.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UserRole, UserStatus } from './enums/user.enum.js';

// Gộp UserService + UserRepository của Express:
// @InjectModel(User.name) chính là Model mongoose, gọi thẳng find/create...
// (giống kickoff-store inject Repository<User> của TypeORM)
@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  // Dùng trong JwtStrategy: lấy user không kèm password
  async findAuthUser(id: string): Promise<AuthUser | null> {
    return this.userModel.findById(id).select('-password').lean<AuthUser>();
  }

  findByEmail(email: string) {

    if(!email){
      throw new NotFoundException("không tìm thấy Email")
    }
    return this.userModel.findOne({ email: email?.toLowerCase().trim() });
  }

  findById(id: string) {
    return this.userModel.findById(id);
  }

  create(data: Partial<User>) {
    return this.userModel.create(data);
  }

  // GET /admin/all-users?search=&role=&status=&page=&limit=
  async filterAllUsers(query: Record<string, any>) {
    const filter: Record<string, any> = {};
    if (query.search) {
      filter.$or = [
        { username: iRegex(query.search) },
        { email: iRegex(query.search) },
      ];
    }
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;

    const { page, limit, skip } = getPagination(query, 10);
    const [users, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-password')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.userModel.countDocuments(filter),
    ]);
    return { total, page, limit, totalPages: Math.ceil(total / limit), users };
  }

  // GET /admin/users/stats
  async getUserStats() {
    const now = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(now.getDate() - 7);

    const [totalUsers, activeUsers, blockedUsers, newUsers] = await Promise.all(
      [
        this.userModel.countDocuments({ role: UserRole.USER }),
        this.userModel.countDocuments({
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
        }),
        this.userModel.countDocuments({
          role: UserRole.USER,
          status: UserStatus.BLOCKED,
        }),
        this.userModel.countDocuments({
          role: UserRole.USER,
          created_at: { $gte: sevenDaysAgo, $lte: now },
        }),
      ],
    );
    return { totalUsers, activeUsers, blockedUsers, newUsers };
  }

  // POST /admin/add/users
  async adminAddUser(dto: AdminCreateUserDto) {
    const { username, email, password, phone } = dto;
    const role = dto.role ?? UserRole.USER;
    const status = dto.status ?? UserStatus.ACTIVE;

    if (await this.userModel.exists({ username })) {
      throw new BadRequestException('Username already exists');
    }
    if (await this.userModel.exists({ email: email.toLowerCase().trim() })) {
      throw new BadRequestException('Email already exists');
    }
    if (phone && (await this.userModel.exists({ phone }))) {
      throw new BadRequestException('Phone already exists');
    }

    const user = await this.userModel.create({
      username,
      email,
      password: await bcrypt.hash(password, 10),
      phone: phone || undefined,
      role,
      status,
    });
    return this.withoutPassword(user.toObject());
  }

  // PATCH /user/me (người dùng tự sửa) - chỉ cho sửa username, phone
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { username: dto.username, phone: dto.phone },
        { returnDocument: 'after', runValidators: true },
      )
      .select('-password');
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // PATCH /admin/users/update/:id - có kiểm tra trùng username/phone
  async updateUser(id: string, dto: UpdateProfileDto) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const updateData: Record<string, unknown> = {};

    if (dto.username !== undefined) {
      const newUsername = dto.username.trim();
      if (!newUsername)
        throw new BadRequestException('Tên đăng nhập không được để trống');
      if (
        newUsername !== user.username &&
        (await this.userModel.exists({ username: newUsername }))
      ) {
        throw new BadRequestException('Tên đăng nhập đã tồn tại');
      }
      updateData.username = newUsername;
    }

    if (dto.phone !== undefined) {
      const newPhone = dto.phone.trim();
      if (newPhone) {
        if (
          newPhone !== user.phone &&
          (await this.userModel.exists({ phone: newPhone }))
        ) {
          throw new BadRequestException('Số điện thoại đã tồn tại');
        }
        updateData.phone = newPhone;
      } else {
        // xoá phone: dùng $unset để không vi phạm unique sparse index
        updateData.$unset = { phone: 1 };
      }
    }

    return this.userModel
      .findByIdAndUpdate(id, updateData, {
        returnDocument: 'after',
        runValidators: true,
      })
      .select('-password');
  }

  // PATCH /admin/users/:id/status
  async updateUserStatus(id: string, status: UserStatus) {
    const user = await this.userModel
      .findByIdAndUpdate(
        id,
        { status },
        { returnDocument: 'after', runValidators: true },
      )
      .select('-password');
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    return user;
  }

  withoutPassword<T extends { password?: string }>(
    user: T,
  ): Omit<T, 'password'> {
    const { password: _password, ...rest } = user;
    return rest;
  }
}
