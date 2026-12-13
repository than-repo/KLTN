import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  CourseStreakResponseDto,
  StudyHeartbeatDto,
  StudyHeartbeatResponseDto,
} from '../dtos/course-streak.dto';
import {
  COURSE_STREAK_REPOSITORY,
  type CourseStreakAccessFailure,
  type CourseStreakScope,
  type CourseStudyHeartbeat,
  type CourseStudyHeartbeatWrite,
  type ICourseStreakRepository,
} from '../interfaces/course-streak.repository.interface';

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const TARGET_MILLISECONDS = 300_000;
const MAX_HEARTBEAT_GAP = 30_000;
const DAY_MILLISECONDS = 86_400_000;

const studyClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function studyDayAt(now: Date) {
  const parts = new Map(
    studyClock
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const date = new Date(
    Date.UTC(parts.get('year')!, parts.get('month')! - 1, parts.get('day')),
  );
  const millisecondsIntoDay =
    ((parts.get('hour')! * 60 + parts.get('minute')!) * 60 +
      parts.get('second')!) *
      1000 +
    now.getUTCMilliseconds();
  return { date, millisecondsIntoDay };
}

function dateString(day: Date): string {
  return day.toISOString().slice(0, 10);
}

@Injectable()
export class CourseStreakService {
  constructor(
    @Inject(COURSE_STREAK_REPOSITORY)
    private readonly repository: ICourseStreakRepository,
  ) {}

  async getStreak(scope: CourseStreakScope): Promise<CourseStreakResponseDto> {
    const { date: today } = studyDayAt(new Date());
    const days = await this.repository.findStudyDays(
      scope,
      today,
      TARGET_MILLISECONDS,
    );
    if (typeof days === 'string') this.rejectAccess(days);

    let run = 0;
    let longestDays = 0;
    let lastQualifiedDate: Date | undefined;
    let todaySeconds = 0;

    for (const { activityDate, activeMilliseconds } of days) {
      if (activityDate.getTime() === today.getTime()) {
        todaySeconds = Math.floor(activeMilliseconds / 1000);
      }
      if (activeMilliseconds < TARGET_MILLISECONDS) continue;

      const previous = lastQualifiedDate?.getTime();
      run =
        previous !== undefined &&
        activityDate.getTime() - previous === DAY_MILLISECONDS
          ? run + 1
          : 1;
      longestDays = Math.max(longestDays, run);
      lastQualifiedDate = activityDate;
    }

    const currentDays =
      lastQualifiedDate &&
      today.getTime() - lastQualifiedDate.getTime() <= DAY_MILLISECONDS
        ? run
        : 0;
    return {
      activityDate: dateString(today),
      currentDays,
      longestDays,
      todaySeconds,
      targetSeconds: TARGET_MILLISECONDS / 1000,
      lastQualifiedDate: lastQualifiedDate
        ? dateString(lastQualifiedDate)
        : null,
      timeZone: TIME_ZONE,
    };
  }

  async heartbeat(
    scope: CourseStreakScope,
    input: StudyHeartbeatDto,
  ): Promise<StudyHeartbeatResponseDto> {
    const result = await this.repository.writeHeartbeat(
      scope,
      input.lessonId,
      (latest) => this.calculateHeartbeat(latest, input.cursor, new Date()),
    );
    if (typeof result === 'string') this.rejectAccess(result);
    return {
      cursor: result.heartbeatCursor,
      activityDate: dateString(result.activityDate),
      todaySeconds: Math.floor(result.activeMilliseconds / 1000),
      goalReached: result.activeMilliseconds >= TARGET_MILLISECONDS,
    };
  }

  private calculateHeartbeat(
    latest: CourseStudyHeartbeat | null,
    cursor: string | undefined,
    now: Date,
  ): CourseStudyHeartbeatWrite {
    const { date, millisecondsIntoDay } = studyDayAt(now);
    if (
      (cursor !== undefined && cursor !== latest?.heartbeatCursor) ||
      (latest && now < latest.heartbeatAt)
    ) {
      throw new ConflictException(
        'The study timer has changed. Reopen the lesson to continue tracking.',
      );
    }

    const sameDay =
      latest !== null && latest.activityDate.getTime() === date.getTime();
    const gap =
      latest && cursor !== undefined
        ? now.getTime() - latest.heartbeatAt.getTime()
        : 0;
    const credited = gap <= MAX_HEARTBEAT_GAP ? gap : 0;
    const todayCredit = sameDay
      ? credited
      : Math.min(credited, millisecondsIntoDay);
    const previousCredit = credited - todayCredit;
    const today = {
      activityDate: date,
      activeMilliseconds: Math.min(
        TARGET_MILLISECONDS,
        (sameDay ? latest.activeMilliseconds : 0) + todayCredit,
      ),
      heartbeatAt: now,
      heartbeatCursor: randomUUID(),
    };

    if (latest && previousCredit > 0) {
      return {
        today,
        previousDay: {
          activityDate: latest.activityDate,
          activeMilliseconds: Math.min(
            TARGET_MILLISECONDS,
            latest.activeMilliseconds + previousCredit,
          ),
        },
      };
    }
    return { today };
  }

  private rejectAccess(reason: CourseStreakAccessFailure): never {
    if (reason === 'enrollment') {
      throw new ForbiddenException('You do not have access to this course.');
    }
    throw new NotFoundException(
      reason === 'course'
        ? 'Course not found.'
        : 'Learning material not found.',
    );
  }
}
