//src\features\upload\upload.controller.ts
import {
  Body,
  Controller,
  FileTypeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../features/auth/guards/jwt-auth.guard';
import { UploadService } from './upload.service';
import {
  GetUploadSignatureDto,
  SignatureResponseDto,
} from './dtos/get-upload-signature.dto';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from 'generated/prisma/enums';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';

const maxAvatarBytes = 5 * 1024 * 1024;

@ApiTags('Upload')
@Controller({ path: 'upload', version: '1' })
@UseGuards(JwtAuthGuard)
@Throttle({ default: { ttl: 60, limit: 20 } })
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @ApiOperation({ summary: 'Get signature for cloud' })
  @ApiAcceptedResponse({ type: SignatureResponseDto })
  @ApiBadRequestResponse()
  @ApiBody({ type: GetUploadSignatureDto })
  @Roles(
    UserRole.INSTRUCTOR,
    UserRole.LEARNER,
    UserRole.REVIEWER,
    UserRole.ADMIN,
  )
  @UseGuards(RolesGuard)
  @Post('signature')
  getUploadSignature(@Body() dto: GetUploadSignatureDto): SignatureResponseDto {
    return this.uploadService.getUploadSignature(dto);
  }

  @Post('avatar')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Upload a profile photo for the signed-in user' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({
    schema: { properties: { avatarUrl: { type: 'string', format: 'uri' } } },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: maxAvatarBytes + 1 } }),
  )
  uploadAvatar(
    @CurrentUser('sub') userId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
            errorMessage: 'Choose a JPEG, PNG, or WebP image',
          }),
        ],
      }),
    )
    file: { buffer: Buffer },
  ) {
    return this.uploadService.uploadAvatar(userId, file.buffer);
  }
}
