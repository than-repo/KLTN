import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { UserRole } from 'generated/prisma/enums';

export class PublicUserResponseDto {
  @ApiProperty({ description: 'User ID (UUID)' })
  @Expose()
  id!: string;

  @ApiProperty()
  @Expose()
  fullName!: string;

  @ApiPropertyOptional()
  @Expose()
  avatarUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Expose()
  headline?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Expose()
  bio?: string | null;

  @ApiProperty({ enum: UserRole })
  @Expose()
  role!: UserRole;

  @ApiPropertyOptional()
  @Expose()
  createdAt!: Date; // Only show creation date publicly
}
