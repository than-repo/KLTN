import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { LearningPaginationMetaDto } from './v2/learning-course-v2-response.dto';

export class PublicCurriculumSectionDto {
  @ApiProperty()
  @Expose()
  id!: string;

  @ApiProperty()
  @Expose()
  title!: string;

  @ApiProperty()
  @Expose()
  sectionIndex!: number;

  @ApiProperty()
  @Expose()
  lessonCount!: number;
}

export class PublicCurriculumLessonDto {
  @ApiProperty()
  @Expose()
  id!: string;

  @ApiProperty()
  @Expose()
  title!: string;

  @ApiProperty()
  @Expose()
  lessonIndex!: number;
}

class PublicCurriculumPageDto {
  @ApiProperty({ type: LearningPaginationMetaDto })
  @Expose()
  @Type(() => LearningPaginationMetaDto)
  meta!: LearningPaginationMetaDto;
}

export class PublicCurriculumSectionsDto extends PublicCurriculumPageDto {
  @ApiProperty({ type: [PublicCurriculumSectionDto] })
  @Expose()
  @Type(() => PublicCurriculumSectionDto)
  data!: PublicCurriculumSectionDto[];
}

export class PublicCurriculumLessonsDto extends PublicCurriculumPageDto {
  @ApiProperty({ type: [PublicCurriculumLessonDto] })
  @Expose()
  @Type(() => PublicCurriculumLessonDto)
  data!: PublicCurriculumLessonDto[];
}
