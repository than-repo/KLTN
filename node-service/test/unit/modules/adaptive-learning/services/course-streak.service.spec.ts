import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type {
  CourseStudyDay,
  CourseStudyHeartbeat,
  ICourseStreakRepository,
} from '../../../../../src/features/adaptive-learning/interfaces/course-streak.repository.interface';
import { CourseStreakService } from '../../../../../src/features/adaptive-learning/services/course-streak.service';

describe(CourseStreakService.name, () => {
  const scope = { learnerId: 'learner', courseId: 'course' };
  const lessonId = 'lesson';
  let latest: CourseStudyHeartbeat | null;
  let days: Map<string, CourseStudyDay>;
  let repository: jest.Mocked<ICourseStreakRepository>;
  let service: CourseStreakService;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-13T03:00:00.000Z') });
    latest = null;
    days = new Map();
    repository = {
      findStudyDays: jest.fn<
        ReturnType<ICourseStreakRepository['findStudyDays']>,
        Parameters<ICourseStreakRepository['findStudyDays']>
      >(() => Promise.resolve([...days.values()])),
      writeHeartbeat: jest.fn<
        ReturnType<ICourseStreakRepository['writeHeartbeat']>,
        Parameters<ICourseStreakRepository['writeHeartbeat']>
      >((_scope, _lessonId, decide) => {
        const { today, previousDay } = decide(latest);
        if (previousDay)
          days.set(previousDay.activityDate.toISOString(), previousDay);
        latest = today;
        days.set(today.activityDate.toISOString(), today);
        return Promise.resolve(today);
      }),
    };
    service = new CourseStreakService(repository);
  });

  afterEach(() => jest.useRealTimers());

  it('qualifies after five minutes accumulated across visits and lessons', async () => {
    let heartbeat = await service.heartbeat(scope, { lessonId });
    expect(heartbeat.todaySeconds).toBe(0);

    for (let beat = 0; beat < 10; beat += 1) {
      jest.advanceTimersByTime(15_000);
      heartbeat = await service.heartbeat(scope, {
        lessonId,
        cursor: heartbeat.cursor,
      });
    }
    expect(heartbeat.todaySeconds).toBe(150);

    jest.advanceTimersByTime(60_000);
    const otherLessonId = 'other-lesson';
    heartbeat = await service.heartbeat(scope, { lessonId: otherLessonId });
    expect(heartbeat.todaySeconds).toBe(150);
    for (let beat = 0; beat < 10; beat += 1) {
      jest.advanceTimersByTime(beat === 9 ? 14_999 : 15_000);
      heartbeat = await service.heartbeat(scope, {
        lessonId: otherLessonId,
        cursor: heartbeat.cursor,
      });
    }
    expect(heartbeat).toMatchObject({ todaySeconds: 299, goalReached: false });

    jest.advanceTimersByTime(1);
    await expect(
      service.heartbeat(scope, {
        lessonId: otherLessonId,
        cursor: heartbeat.cursor,
      }),
    ).resolves.toMatchObject({ todaySeconds: 300, goalReached: true });
    await expect(service.getStreak(scope)).resolves.toMatchObject({
      currentDays: 1,
      longestDays: 1,
      todaySeconds: 300,
      lastQualifiedDate: '2026-12-13',
    });
  });

  it('drops long gaps and rejects duplicate or superseded cursors', async () => {
    const start = await service.heartbeat(scope, { lessonId });
    jest.advanceTimersByTime(30_001);
    const resumed = await service.heartbeat(scope, {
      lessonId,
      cursor: start.cursor,
    });
    expect(resumed.todaySeconds).toBe(0);
    await expect(
      service.heartbeat(scope, { lessonId, cursor: start.cursor }),
    ).rejects.toBeInstanceOf(ConflictException);

    const anotherTab = await service.heartbeat(scope, { lessonId });
    await expect(
      service.heartbeat(scope, { lessonId, cursor: resumed.cursor }),
    ).rejects.toBeInstanceOf(ConflictException);
    jest.advanceTimersByTime(15_000);
    await expect(
      service.heartbeat(scope, { lessonId, cursor: anotherTab.cursor }),
    ).resolves.toMatchObject({ todaySeconds: 15 });
  });

  it('splits a heartbeat interval at midnight in the study time zone', async () => {
    jest.setSystemTime(new Date('2026-12-13T16:59:50.000Z'));
    const beforeMidnight = await service.heartbeat(scope, { lessonId });
    expect(beforeMidnight.activityDate).toBe('2026-12-13');

    jest.advanceTimersByTime(20_000);
    await expect(
      service.heartbeat(scope, { lessonId, cursor: beforeMidnight.cursor }),
    ).resolves.toMatchObject({ activityDate: '2026-12-14', todaySeconds: 10 });
    expect(days.get('2026-12-13T00:00:00.000Z')?.activeMilliseconds).toBe(
      10_000,
    );
  });

  it('keeps the streak active through the day after qualification and breaks it after a missed day', async () => {
    const day = (date: string): CourseStudyDay => ({
      activityDate: new Date(`${date}T00:00:00.000Z`),
      activeMilliseconds: 300_000,
    });
    for (const date of [
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-11',
      '2026-12-12',
    ]) {
      days.set(date, day(date));
    }

    await expect(service.getStreak(scope)).resolves.toMatchObject({
      currentDays: 2,
      longestDays: 3,
      todaySeconds: 0,
      lastQualifiedDate: '2026-12-12',
    });
    jest.advanceTimersByTime(86_400_000);
    await expect(service.getStreak(scope)).resolves.toMatchObject({
      currentDays: 0,
      longestDays: 3,
    });
  });

  it('returns an empty streak when a learner has no study history', async () => {
    await expect(service.getStreak(scope)).resolves.toMatchObject({
      activityDate: '2026-12-13',
      currentDays: 0,
      longestDays: 0,
      todaySeconds: 0,
      targetSeconds: 300,
      lastQualifiedDate: null,
    });
  });

  it('rejects inaccessible courses and unavailable learning materials', async () => {
    repository.findStudyDays.mockResolvedValueOnce('enrollment');
    await expect(service.getStreak(scope)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    repository.writeHeartbeat.mockResolvedValueOnce('lesson');
    await expect(service.heartbeat(scope, { lessonId })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
