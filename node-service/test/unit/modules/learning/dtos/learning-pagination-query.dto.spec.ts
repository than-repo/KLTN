import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LearningPaginationQueryDto } from '../../../../../src/features/learning/dtos/v2/learning-pagination-query.dto';

describe(LearningPaginationQueryDto.name, () => {
  it('rejects a page that would produce an unsafe offset', () => {
    const query = plainToInstance(LearningPaginationQueryDto, {
      page: '1e20',
    });
    expect(validateSync(query)).toEqual([
      expect.objectContaining({ property: 'page' }),
    ]);
  });
});
