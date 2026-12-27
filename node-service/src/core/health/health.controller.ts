import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { SkipResponseFormatting } from '../../common/decorators/skip-response-formatting.decorator';

@Controller('health')
export class HealthController {
  @Get()
  @SkipThrottle()
  @SkipResponseFormatting()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
