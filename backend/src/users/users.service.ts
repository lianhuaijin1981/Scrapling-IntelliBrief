import { Injectable, NotFoundException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { users, departments } from '../database/schema';
import { eq } from 'drizzle-orm';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(@Inject(DRIZZLE) private db: drizzle<any, any>) {}

  async findAll() {
    return this.db.select().from(users).leftJoin(departments, eq(users.departmentId, departments.id));
  }

  async findOne(id: number) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!user) {
      throw new NotFoundException(`用户ID ${id} 不存在`);
    }
    return user;
  }

  async create(createUserDto: CreateUserDto) {
    const { password, ...rest } = createUserDto;
    const hashedPassword = await require('bcrypt').hash(password, 10);
    
    const [newUser] = await this.db.insert(users).values({
      ...rest,
      password: hashedPassword,
    }).returning();
    
    return newUser;
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    // 如果更新密码，需要加密
    if (updateUserDto.password) {
      updateUserDto.password = await require('bcrypt').hash(updateUserDto.password, 10);
    }
    
    const [updatedUser] = await this.db.update(users)
      .set({ ...updateUserDto, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
      
    if (!updatedUser) {
      throw new NotFoundException(`用户ID ${id} 不存在`);
    }
    
    return updatedUser;
  }

  async remove(id: number) {
    const [deletedUser] = await this.db.delete(users)
      .where(eq(users.id, id))
      .returning();
      
    if (!deletedUser) {
      throw new NotFoundException(`用户ID ${id} 不存在`);
    }
    
    return deletedUser;
  }
}