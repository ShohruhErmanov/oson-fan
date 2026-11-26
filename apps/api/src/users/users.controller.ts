import { Controller, DefaultValuePipe, Get, NotFoundException, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type RequestUser } from '../common/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

const publicUserSelect = { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true, lastLoginAt: true } as const;

@ApiTags('users')
@ApiBearerAuth()
@Controller()
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('users/me')
  async me(@CurrentUser() user: RequestUser) {
    const row = await this.prisma.user.findFirst({
      where: { id: user.id, deletedAt: null },
      select: { ...publicUserSelect, studentProfile: { select: { totalXp: true, currentStreak: true } } },
    });
    if (!row) throw new NotFoundException('Foydalanuvchi topilmadi');
    return row;
  }

  @Roles('ADMIN')
  @Get('admin/users')
  async list(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(25), ParseIntPipe) pageSize: number,
  ) {
    const take = Math.min(100, Math.max(1, pageSize));
    const skip = (Math.max(1, page) - 1) * take;
    const where = { deletedAt: null };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: publicUserSelect, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: Math.max(1, page), pageSize: take };
  }
}
