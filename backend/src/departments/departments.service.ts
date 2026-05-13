import { Injectable, NotFoundException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { departments } from '../database/schema';
import { eq } from 'drizzle-orm';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Injectable()
export class DepartmentsService {
  constructor(@Inject(DRIZZLE) private db: drizzle<any, any>) {}

  async findAll() {
    return this.db.select().from(departments);
  }

  async findOne(id: number) {
    const [department] = await this.db.select().from(departments).where(eq(departments.id, id)).limit(1);
    if (!department) {
      throw new NotFoundException(`部门ID ${id} 不存在`);
    }
    return department;
  }

  async create(createDepartmentDto: CreateDepartmentDto) {
    const [newDepartment] = await this.db.insert(departments).values(createDepartmentDto).returning();
    return newDepartment;
  }

  async update(id: number, updateDepartmentDto: UpdateDepartmentDto) {
    const [updatedDepartment] = await this.db.update(departments)
      .set({ ...updateDepartmentDto, updatedAt: new Date() })
      .where(eq(departments.id, id))
      .returning();
      
    if (!updatedDepartment) {
      throw new NotFoundException(`部门ID ${id} 不存在`);
    }
    
    return updatedDepartment;
  }

  async remove(id: number) {
    const [deletedDepartment] = await this.db.delete(departments)
      .where(eq(departments.id, id))
      .returning();
      
    if (!deletedDepartment) {
      throw new NotFoundException(`部门ID ${id} 不存在`);
    }
    
    return deletedDepartment;
  }
}