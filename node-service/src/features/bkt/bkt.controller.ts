import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseEnumPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery } from '@nestjs/swagger';
import type { BktAssessmentReplay } from './bkt.interfaces';
import {
  BktV72MasteryPolicy,
  BktV72Scenario,
  BktV7Service,
} from './services/bkt-v7.service';
import { BktService } from './services/bkt.service';

@Controller({
  path: 'bkt',
  version: '1',
})
export class BktController {
  constructor(
    private readonly bktService: BktService,
    private readonly bktV7Service: BktV7Service,
  ) {}

  @Post('train')
  async train() {
    await this.bktService.trainFromCsv();
    return 'Yes';
  }

  @Get('one-user7.1')
  @ApiOperation({ summary: 'Replay V7 post-quiz mastery' })
  @ApiOkResponse({
    description: 'Parameters, mastery before and after, and predictions.',
  })
  viewOne7_1(): BktAssessmentReplay[] {
    return this.bktV7Service.viewOneCaseV7_1();
  }

  @Get('one-user7.2')
  @ApiOperation({ summary: 'Replay V7.2 with a mastery limit' })
  @ApiQuery({ name: 'scenario', enum: BktV72Scenario, required: false })
  @ApiQuery({
    name: 'policy',
    enum: BktV72MasteryPolicy,
    required: false,
    description:
      'Defaults to conditional. Select adaptive to use rolling quiz accuracy.',
  })
  @ApiOkResponse({
    description: 'Parameters, mastery changes, and predictions per quiz.',
  })
  viewOne7_2(
    @Query(
      'scenario',
      new DefaultValuePipe(BktV72Scenario.RECOVERY),
      new ParseEnumPipe(BktV72Scenario),
    )
    scenario: BktV72Scenario,
    @Query(
      'policy',
      new DefaultValuePipe(BktV72MasteryPolicy.CONDITIONAL),
      new ParseEnumPipe(BktV72MasteryPolicy),
    )
    policy: BktV72MasteryPolicy,
  ): BktAssessmentReplay[] {
    return this.bktV7Service.viewOneCaseV7_2(scenario, policy);
  }
}
