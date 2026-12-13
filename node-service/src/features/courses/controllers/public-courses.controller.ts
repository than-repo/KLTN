import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  LearnerCourseQueryDto,
  PublicCourseIdsQueryDto,
} from '../dtos/course/query-course.dto';
import { CategoriesService } from '../services/categories.service';
import { CoursesService } from '../services/courses.service';
import { PaginatedResponse } from '../dtos/paginated-response.dto';
import { Throttle } from '@nestjs/throttler';
import { CourseResponseDto } from '../dtos/course/course-response.dto';
import { PaginatedCourseResponseDto } from '../dtos/course/paginated-course.dto';
import {
  CourseCurriculumSectionParamDto,
  CourseSlugParamDto,
} from '../dtos/course/param-course.dto';
import { CategoryTreeResponseDto } from '../dtos/category/category-response.dto';
import {
  PublicCurriculumLessonsDto,
  PublicCurriculumSectionsDto,
} from '../../learning/dtos/public-curriculum.dto';
import { LearningPaginationQueryDto } from '../../learning/dtos/v2/learning-pagination-query.dto';
import { LearningCoursesV2Service } from '../../learning/services/learning-courses-v2.service';

@ApiTags('Course - Public API')
@Controller({ path: 'courses/public', version: '1' })
@Throttle({ default: { ttl: 60_000, limit: 60 } })
export class PublicCoursesController {
  constructor(
    private readonly coursesService: CoursesService,
    private readonly categoriesService: CategoriesService,
    private readonly learningCourses: LearningCoursesV2Service,
  ) {}

  @ApiOperation({
    summary: 'Gets categories as a tree - Public API',
  })
  @ApiOkResponse({
    type: CategoryTreeResponseDto,
    isArray: true,
  })
  @ApiBadRequestResponse()
  @Get('/category-tree')
  async findAllAsTree(): Promise<CategoryTreeResponseDto[]> {
    return this.categoriesService.findAllAsTree();
  }

  @ApiOperation({ summary: 'Gets courses - Public API' })
  @ApiOkResponse({ type: PaginatedCourseResponseDto })
  @ApiBadRequestResponse()
  @Get()
  async findAllPublic(
    @Query() dto: LearnerCourseQueryDto,
  ): Promise<PaginatedResponse<CourseResponseDto>> {
    return this.coursesService.findAllPublic(dto);
  }

  @ApiOperation({ summary: 'Gets public courses by IDs - Public API' })
  @ApiOkResponse({ type: CourseResponseDto, isArray: true })
  @ApiBadRequestResponse()
  @Get('/by-ids')
  async findPublicCoursesByIds(
    @Query() query: PublicCourseIdsQueryDto,
  ): Promise<CourseResponseDto[]> {
    return this.coursesService.findPublicCoursesByIds(query.ids);
  }

  @ApiOperation({ summary: 'Gets course by slug - Public API' })
  @ApiOkResponse({ type: CourseResponseDto })
  @ApiBadRequestResponse()
  @Get(':slug')
  async findCourseBySlug(
    @Param() param: CourseSlugParamDto,
  ): Promise<CourseResponseDto> {
    return this.coursesService.findCourseBySlug(param.slug);
  }

  @Get(':slug/curriculum')
  @ApiOperation({ summary: 'List sections in the published course outline' })
  @ApiOkResponse({ type: PublicCurriculumSectionsDto })
  async getCurriculumSections(
    @Param() param: CourseSlugParamDto,
    @Query() query: LearningPaginationQueryDto,
  ): Promise<PublicCurriculumSectionsDto> {
    const course = await this.coursesService.findCourseBySlug(param.slug);
    return this.learningCourses.getPublicCurriculumSections(course.id, query);
  }

  @Get(':slug/curriculum/sections/:sectionId/lessons')
  @ApiOperation({ summary: 'List lesson titles in a published course section' })
  @ApiOkResponse({ type: PublicCurriculumLessonsDto })
  async getCurriculumLessons(
    @Param() param: CourseCurriculumSectionParamDto,
    @Query() query: LearningPaginationQueryDto,
  ): Promise<PublicCurriculumLessonsDto> {
    const course = await this.coursesService.findCourseBySlug(param.slug);
    return this.learningCourses.getPublicCurriculumLessons(
      course.id,
      param.sectionId,
      query,
    );
  }
}
