import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../common/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Teachers may only see classes they are assigned to (ClassTeacher). Admins see all.
 * This is the server-side boundary that stops a teacher from reading another school's students.
 */
@Injectable()
export class ClassesService {
  constructor(private readonly prisma: PrismaService) {}

  async assertCanManage(user: RequestUser, classId: string): Promise<void> {
    const cls = await this.prisma.schoolClass.findFirst({ where: { id: classId, deletedAt: null }, select: { id: true } });
    if (!cls) throw new NotFoundException('Sinf topilmadi');
    if (user.role === 'ADMIN') return;
    if (user.role !== 'TEACHER') throw new ForbiddenException('Bu amal uchun ruxsat yo‘q');
    const link = await this.prisma.classTeacher.findFirst({ where: { classId, teacher: { userId: user.id } }, select: { classId: true } });
    if (!link) throw new ForbiddenException('Siz bu sinfga biriktirilmagansiz');
  }

  async listMine(user: RequestUser) {
    return this.prisma.schoolClass.findMany({
      where: { deletedAt: null, ...(user.role === 'ADMIN' ? {} : { teachers: { some: { teacher: { userId: user.id } } } }) },
      select: { id: true, name: true, gradeLevel: true, school: { select: { id: true, name: true } }, _count: { select: { students: true } } },
      orderBy: [{ gradeLevel: 'asc' }, { name: 'asc' }],
    });
  }

  async students(user: RequestUser, classId: string) {
    await this.assertCanManage(user, classId);
    // Only the fields a teacher needs; no email or other contact data.
    return this.prisma.studentProfile.findMany({
      where: { classId, user: { deletedAt: null } },
      select: { userId: true, totalXp: true, currentStreak: true, user: { select: { fullName: true } } },
      orderBy: { user: { fullName: 'asc' } },
    });
  }
}
