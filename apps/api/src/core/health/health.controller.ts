import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { ApiError, ErrorCode } from '../http/api-error.js';
import { PrismaService } from '../database/prisma.service.js';

export class HealthStatus {
  /** Always `ok` in a 200 answer. */
  status: 'ok';
}

/** Health check for the hosting platform and uptime monitoring (#9, #49). */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** The API is up and can reach the database. */
  @Get()
  @ApiOkResponse({ type: HealthStatus })
  @ApiServiceUnavailableResponse({ type: ApiError })
  async check(): Promise<HealthStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      throw new ServiceUnavailableException('The database is unreachable.', {
        cause: error,
        errorCode: ErrorCode.DatabaseUnavailable,
      });
    }
    return { status: 'ok' };
  }
}
