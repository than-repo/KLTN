//src\common\cloudinary\cloudinary.service.ts
import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(private readonly configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.getOrThrow('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.getOrThrow('CLOUDINARY_API_KEY'),
      api_secret: this.configService.getOrThrow('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  /**
   * Generate signature for secure signed upload
   */
  generateSignature(paramsToSign: Record<string, any>): string {
    const timestamp = Math.round(Date.now() / 1000);

    return cloudinary.utils.api_sign_request(
      { timestamp, ...paramsToSign },
      this.configService.getOrThrow('CLOUDINARY_API_SECRET'),
    );
  }

  uploadImage(buffer: Buffer, folder: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image' },
        (error, result) => {
          if (error || !result?.secure_url) {
            this.logger.error(
              error?.message ?? 'Cloudinary returned no image URL',
            );
            reject(
              new BadGatewayException('Unable to upload the profile photo'),
            );
            return;
          }

          resolve(result.secure_url);
        },
      );
      stream.on('error', reject);
      stream.end(buffer);
    });
  }

  /**
   * Verify Cloudinary webhook signature (security)
   */
  verifyWebhookSignature(
    body: any,
    timestamp: string | number, //  can receive string from header
    signature: string,
  ): boolean {
    try {
      // Convert timestamp to number (Cloudinary SDK requires number)
      const ts =
        typeof timestamp === 'string' ? parseInt(timestamp, 10) : timestamp;

      return cloudinary.utils.verifyNotificationSignature(
        JSON.stringify(body),
        ts, //  now guaranteed number
        signature,
        this.configService.getOrThrow('CLOUDINARY_API_SECRET'),
      );
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      return false;
    }
  }
}
