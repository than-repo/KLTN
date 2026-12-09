import { Test } from '@nestjs/testing';
import { BktModule } from '../../../../src/features/bkt/bkt.module';
import { BktAssessmentService } from '../../../../src/features/bkt/services/bkt-assessment.service';

describe('BktModule', () => {
  it('provides the assessment service to an importing module', async () => {
    const assessmentConsumer = Symbol('assessmentConsumer');
    const module = await Test.createTestingModule({
      imports: [BktModule],
      providers: [
        {
          provide: assessmentConsumer,
          inject: [BktAssessmentService],
          useFactory: (service: BktAssessmentService) => service,
        },
      ],
    }).compile();

    try {
      expect(module.get(assessmentConsumer)).toBeInstanceOf(
        BktAssessmentService,
      );
    } finally {
      await module.close();
    }
  });
});
