import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from "ts-fsrs";

export type SrsCardType = "CHORD_PAIR" | "SCALE" | "SONG" | "RHYTHM";
export type FsrsRatingValue = 1 | 2 | 3 | 4; // Again=1, Hard=2, Good=3, Easy=4

export interface PersistedSrsState {
  dueAt: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  state: number;
  lastReviewAt?: Date | null;
}

const f = fsrs({ request_retention: 0.9 });

export function mapPerformanceToFsrsRating(params: {
  manualRating?: FsrsRatingValue;
  accuracyPct?: number;
  achievedTempoPct?: number;
}): Grade {
  if (params.manualRating) {
    if (params.manualRating === 1) return Rating.Again;
    if (params.manualRating === 2) return Rating.Hard;
    if (params.manualRating === 3) return Rating.Good;
    return Rating.Easy;
  }

  const metric = params.accuracyPct ?? params.achievedTempoPct ?? 80;
  if (metric < 60) return Rating.Again;
  if (metric < 80) return Rating.Hard;
  if (metric < 95) return Rating.Good;
  return Rating.Easy;
}

function toFsrsCard(input: PersistedSrsState | null, now: Date): Card {
  if (!input || input.reps === 0) {
    return createEmptyCard(now);
  }
  return {
    due: new Date(input.dueAt),
    stability: input.stability,
    difficulty: input.difficulty,
    elapsed_days: input.elapsedDays,
    scheduled_days: input.scheduledDays,
    learning_steps: 0,
    reps: input.reps,
    lapses: input.lapses,
    state: input.state as State,
    last_review: input.lastReviewAt ? new Date(input.lastReviewAt) : undefined,
  };
}

export function scheduleNextSrsCard(
  current: PersistedSrsState | null,
  grade: Grade,
  now = new Date()
): PersistedSrsState {
  const card = toFsrsCard(current, now);
  const record = f.next(card, now, grade);
  const next = record.card;

  return {
    dueAt: new Date(next.due),
    stability: Number(next.stability),
    difficulty: Number(next.difficulty),
    elapsedDays: Math.max(0, Math.round(next.elapsed_days)),
    scheduledDays: Math.max(0, Math.round(next.scheduled_days)),
    reps: next.reps,
    lapses: next.lapses,
    state: Number(next.state),
    lastReviewAt: now,
  };
}

export function getCardRetrievabilityPct(
  cardState: PersistedSrsState,
  now = new Date()
): number {
  if (cardState.reps === 0) return 100;
  const r = f.get_retrievability(toFsrsCard(cardState, now), now, false);
  return Math.max(0, Math.min(100, Math.round(r * 100)));
}
