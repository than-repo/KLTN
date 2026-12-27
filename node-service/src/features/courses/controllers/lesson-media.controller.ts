import {
  BadRequestException,
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsNotEmpty, IsString, MaxLength, isUUID } from 'class-validator';
import type { Request, Response } from 'express';
import { MediaTypeEnum, UserRole } from 'generated/prisma/enums';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import {
  MAX_LESSON_DOCUMENT_BYTES,
  MAX_LESSON_VIDEO_BYTES,
  type StagedLessonFile,
} from '../../../core/storage/lesson-media/lesson-media.storage';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { AuthService } from '../../auth/services/auth.service';
import { FileMediaResponseDto } from '../dtos/file-media/file-media-response.dto';
import type { LessonMediaScope } from '../interfaces/file-media.repository.interface';
import { LessonMediaService } from '../services/lesson-media.service';

type LessonParams = Omit<LessonMediaScope, 'instructorId'>;
type InstructorRequest = Request<LessonParams> & { user: { sub: string } };

const lessonFiles =
  'courses/:courseId/sections/:sectionId/lessons/:lessonId/files';
const multipartFile = {
  schema: {
    type: 'object',
    required: ['file'],
    properties: { file: { type: 'string', format: 'binary' } },
  },
};

class AttachLibraryVideoDto {
  @ApiProperty({ example: 'video1_nestjs.mp4' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  filename!: string;
}

@Injectable()
export class LessonMediaWriteGuard implements CanActivate {
  constructor(private readonly media: LessonMediaService) {}

  async canActivate(context: ExecutionContext) {
    const { params, user } = context
      .switchToHttp()
      .getRequest<InstructorRequest>();
    const { courseId, sectionId, lessonId } = params;
    if (![courseId, sectionId, lessonId].every((id) => isUUID(id))) {
      throw new BadRequestException(
        'Course, section, and lesson IDs must be UUIDs',
      );
    }
    await this.media.ensureCanAttach({
      courseId,
      sectionId,
      lessonId,
      instructorId: user.sub,
    });
    return true;
  }
}

@ApiTags('Lesson Media')
@Controller({ path: 'instructor', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR)
export class InstructorLessonMediaController {
  constructor(private readonly media: LessonMediaService) {}

  @Get('lesson-media/library')
  @ApiOperation({ summary: 'List video filenames in the server media library' })
  @ApiOkResponse({ type: [String] })
  listLibrary() {
    return this.media.listLibraryVideos();
  }

  @Post(lessonFiles + '/library')
  @UseGuards(LessonMediaWriteGuard)
  @ApiOperation({ summary: 'Attach an existing library video to a lesson' })
  @ApiCreatedResponse({ type: FileMediaResponseDto })
  attachLibrary(
    @Param() params: LessonParams,
    @CurrentUser('sub') instructorId: string,
    @Body() body: AttachLibraryVideoDto,
  ) {
    return this.media.attachLibraryVideo(
      { ...params, instructorId },
      body.filename,
    );
  }

  @Post(lessonFiles + '/upload/video')
  @UseGuards(LessonMediaWriteGuard)
  @Throttle({ default: { ttl: 60_000, limit: 6 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_LESSON_VIDEO_BYTES + 1, files: 1, fields: 0 },
    }),
  )
  @ApiOperation({
    summary: 'Upload and attach an MP4 or WebM video (up to 1 GiB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody(multipartFile)
  @ApiCreatedResponse({ type: FileMediaResponseDto })
  uploadVideo(
    @Param() params: LessonParams,
    @CurrentUser('sub') instructorId: string,
    @UploadedFile() file?: StagedLessonFile,
  ) {
    return this.media.upload(
      { ...params, instructorId },
      file,
      MediaTypeEnum.VIDEO,
    );
  }

  @Post(lessonFiles + '/upload/document')
  @UseGuards(LessonMediaWriteGuard)
  @Throttle({ default: { ttl: 60_000, limit: 12 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_LESSON_DOCUMENT_BYTES + 1, files: 1, fields: 0 },
    }),
  )
  @ApiOperation({
    summary: 'Upload and attach a PDF, DOCX, or Markdown file (up to 25 MiB)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody(multipartFile)
  @ApiCreatedResponse({ type: FileMediaResponseDto })
  uploadDocument(
    @Param() params: LessonParams,
    @CurrentUser('sub') instructorId: string,
    @UploadedFile() file?: StagedLessonFile,
  ) {
    return this.media.upload(
      { ...params, instructorId },
      file,
      MediaTypeEnum.DOCUMENT,
    );
  }
}

@ApiTags('Lesson Media')
@Controller({ path: 'lesson-media', version: '1' })
export class LessonMediaContentController {
  constructor(
    private readonly auth: AuthService,
    private readonly media: LessonMediaService,
  ) {}

  @Get([':id/preview', ':id/preview/hls/:asset'])
  @Throttle({ default: { ttl: 60_000, limit: 180 } })
  @ApiOperation({
    summary: 'Read media from the first two lessons of a published course',
  })
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'Media unavailable for preview' })
  async preview(
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
    @Param('asset') asset?: string,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'private, no-store');
    const content = await this.media.getPreview(id, asset);
    return this.sendContent(response, content);
  }

  @Get([':id/content', ':id/content/hls/:asset'])
  @Throttle({ default: { ttl: 60_000, limit: 180 } })
  @ApiOperation({
    summary: 'Read authorized lesson media with HTTP byte ranges',
  })
  async read(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
    @Res() response: Response,
    @Param('asset') asset?: string,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'private, no-store');
    const principal = await this.auth.getSessionPrincipal(
      request.cookies?.refreshToken,
    );
    const content = await this.media.getContent(id, principal, asset);
    return this.sendContent(response, content);
  }

  private sendContent(
    response: Response,
    content: Awaited<ReturnType<LessonMediaService['getContent']>>,
  ): Promise<void> {
    response.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    if (content.download) response.attachment(content.filename);
    response.setHeader('Content-Type', content.mimeType);

    return new Promise((resolve, reject) => {
      response.sendFile(
        content.path,
        { cacheControl: false, acceptRanges: true },
        (error) => {
          if (!error) return resolve();
          if (response.headersSent) {
            response.destroy();
            return resolve();
          }
          const sendError = error as NodeJS.ErrnoException & {
            status?: number;
            headers?: Record<string, string>;
          };
          if (sendError.code === 'ECONNABORTED' || response.destroyed)
            return resolve();
          if (sendError.status === 416) {
            const range = sendError.headers?.['Content-Range'];
            if (range) response.setHeader('Content-Range', range);
            response.status(416).end();
            return resolve();
          }
          response.removeHeader('Content-Disposition');
          response.removeHeader('Content-Type');
          if (sendError.status === 404)
            return reject(new NotFoundException('Lesson media not found'));
          reject(
            new InternalServerErrorException('Could not read lesson media'),
          );
        },
      );
    });
  }
}
