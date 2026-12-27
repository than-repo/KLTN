import { ApiExtraModels, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  LearningLessonDetailResponseDto,
  LearningPaginationMetaDto,
} from './v2/learning-course-v2-response.dto';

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

@ApiExtraModels(PublicCurriculumLessonDto, LearningLessonDetailResponseDto)
export class PublicCurriculumLessonsDto extends PublicCurriculumPageDto {
  @ApiProperty({
    type: 'array',
    description:
      'Only the first two visible lessons across the course include details.',
    items: {
      anyOf: [
        { $ref: getSchemaPath(LearningLessonDetailResponseDto) },
        { $ref: getSchemaPath(PublicCurriculumLessonDto) },
      ],
    },
  })
  @Expose()
  @Type(() => PublicCurriculumLessonDto)
  data!: (PublicCurriculumLessonDto | LearningLessonDetailResponseDto)[];
}
