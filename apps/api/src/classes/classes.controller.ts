import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type RequestUser } from '../common/auth.decorators';
import { ClassesService } from './classes.service';

@ApiTags('classes')
@ApiBearerAuth()
@Roles('TEACHER', 'ADMIN')
@Controller('classes')
export class ClassesController {
  constructor(private readonly classes: ClassesService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.classes.listMine(user);
  }

  @Get(':id/students')
  students(@CurrentUser() user: RequestUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.classes.students(user, id);
  }
}
