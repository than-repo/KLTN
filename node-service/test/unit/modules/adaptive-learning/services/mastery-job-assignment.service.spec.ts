import type { IMasteryJobRepository } from 'src/features/adaptive-learning/interfaces/mastery-job.repository.interface';
import { MasteryJobAssignmentService } from 'src/features/adaptive-learning/services/mastery-job-assignment.service';
import type { MasteryWorker } from 'src/features/adaptive-learning/workers/mastery.worker';

describe('MasteryJobAssignmentService', () => {
  const repository: jest.Mocked<Pick<IMasteryJobRepository, 'assign'>> = {
    assign: jest.fn(),
  };
  const worker: jest.Mocked<Pick<MasteryWorker, 'wake'>> = { wake: jest.fn() };
  const service = new MasteryJobAssignmentService(
    repository as unknown as IMasteryJobRepository,
    worker as unknown as MasteryWorker,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('wakes only the queue assigned to the attempt', async () => {
    const queue = { learnerId: 'learner', courseId: 'course' };
    repository.assign.mockResolvedValue(queue);
    await service.assign('attempt');
    expect(repository.assign).toHaveBeenCalledWith('attempt');
    expect(worker.wake).toHaveBeenCalledTimes(1);
    expect(worker.wake).toHaveBeenCalledWith(queue);
  });

  it('leaves the worker idle when no job was assigned', async () => {
    repository.assign.mockResolvedValue(null);
    await service.assign('attempt');
    expect(worker.wake).not.toHaveBeenCalled();
  });

  it('propagates assignment errors without waking a worker', async () => {
    const error = new Error('Assignment failed');
    repository.assign.mockRejectedValue(error);
    await expect(service.assign('attempt')).rejects.toBe(error);
    expect(worker.wake).not.toHaveBeenCalled();
  });
});
