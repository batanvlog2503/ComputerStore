import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../modules/users/enums/user.enum.js';

// @Roles(UserRole.ADMIN): chỉ GẮN NHÃN "route này cần role gì".
// Người đọc nhãn và chặn là RolesGuard (giống kickoff-store).
// Thay cho middleware authorize("admin") của Express.
export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
