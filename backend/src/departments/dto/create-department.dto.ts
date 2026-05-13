export class CreateDepartmentDto {
  name: string;
  description?: string;
}

export class UpdateDepartmentDto {
  name?: string;
  description?: string;
}