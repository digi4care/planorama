import type {
  Answer,
  Axis,
  ImportanceLevel,
  Question,
  QuestionOption,
  RatingChip,
  Recommendation,
  StateSnapshot,
  StagedEntry,
  VisualState,
} from "./grill-types.js";

export const LEVEL_NAMES: Record<ImportanceLevel, string>;
export const CHECK: string;
export function levelOf(q: Question | null | undefined): ImportanceLevel | null;
export function byLevel(list: Question[]): Question[];
export function navItemTitle(q: Question, level: ImportanceLevel): string;
export function isOpen(q: Question): boolean;
export function timeOf(iso: string | number | null | undefined): string;
export function fmtMs(milliseconds: number): string;
export function isMulti(q: Question | null | undefined): boolean;
export function keysOf(value: Answer | Recommendation | null | undefined): string[];
export function recKeys(q: Question | null | undefined): string[];
export function sameKeys(left: string[], right: string[]): boolean;
export function keyLabel(value: Answer | Recommendation | null | undefined): string;
export function listOf<T>(value: T[] | null | undefined): T[];
export function answeredText(q: Question): string | false | undefined;
export function isTextAnswer(
  answer: Answer | null | undefined,
): answer is Answer & { kind: "text"; text: string };
export function hasOptsView(q: Question, pendingAnswer: Answer | null): boolean;
export function axesOf(snapshot: StateSnapshot | null): Axis[];
export function ratingChips(option: QuestionOption, axes: Axis[]): RatingChip[];
export function stagedLineText(staged: StagedEntry): string;
export function visualKind(visual: VisualState): string;
