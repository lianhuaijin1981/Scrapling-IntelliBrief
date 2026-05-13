export class CreateCollectionDto {
  name: string;
  description?: string;
  departmentId?: number;
  ownerId?: number;
  infoTypes?: any; // JSON array
  retentionDays?: number;
  autoArchive?: boolean;
  allowCrossTopic?: boolean;
}

export class UpdateCollectionDto {
  name?: string;
  description?: string;
  departmentId?: number;
  ownerId?: number;
  infoTypes?: any; // JSON array
  retentionDays?: number;
  autoArchive?: boolean;
  allowCrossTopic?: boolean;
}