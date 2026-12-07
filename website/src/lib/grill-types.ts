export type ImportanceLevel = "careful" | "yours" | "check" | "skim";
export type QuestionStatus = "open" | "answered" | "deferred" | "reopened";
export type AnswerKind = "accept" | "option" | "text";
export type Theme = "system" | "light" | "dark";
export type ViewMode = "questions" | "visualize";
export type Rating = "good" | "mixed" | "poor" | "na";

export interface Axis {
  key: string;
  name: string;
}

export interface Recommendation {
  option?: string;
  options?: string[];
  text?: string;
  why?: string;
}

export interface Answer {
  kind: AnswerKind;
  option?: string;
  options?: string[];
  text?: string;
}

export interface QuestionOption {
  k: string;
  text: string;
  ratings?: Record<string, Rating | undefined>;
}

export interface ThreadMessage {
  who: string;
  text: string;
  at?: string;
}

export interface ExploreRow {
  option: string;
  pros?: string[];
  cons?: string[];
}

export interface ExploreResult {
  at?: string;
  rows: ExploreRow[];
}

export interface Question {
  id: string;
  round: number;
  deps?: string[];
  title: string;
  body: string;
  options?: QuestionOption[];
  rec?: Recommendation | null;
  status: QuestionStatus;
  durable?: boolean;
  updated?: boolean;
  answer?: Answer | null;
  thread?: ThreadMessage[];
  explore?: ExploreResult | null;
  multi?: boolean;
  level?: ImportanceLevel;
  levelReason?: string;
}

export interface AgentState {
  status?: string;
  since?: string;
  handled?: number;
}

export interface VisualDrawing {
  seq?: number;
  since?: string;
}

export interface VisualState {
  kind: string;
  version?: number;
  thread?: ThreadMessage[];
  stale?: boolean;
  drawing?: VisualDrawing | null;
  note?: string;
  at?: string;
}

export interface FinishedState {
  doc?: string;
  visual?: string;
  at?: string;
}

export interface Term {
  term: string;
  def: string;
  avoid?: string[];
}

export interface StateSnapshot {
  project?: string;
  created?: string;
  topic?: string;
  doc?: string;
  intent?: string;
  terms?: Term[];
  axes?: Axis[];
  questions?: Question[];
  agent?: AgentState;
  visual?: VisualState | null;
  finished?: FinishedState | null;
  note?: string;
}

export interface ListenerState {
  listening: boolean;
  via: "serve" | "wait" | "patch" | null;
  at: string | null;
  session: string;
}

export interface StagedEntry {
  answer?: Answer;
  defer?: boolean;
  reopen?: boolean;
  thread?: string[];
}

export interface Draft {
  free?: string;
  thread?: string;
}

export type AnswerAction = Answer & { q: string; type: "answer" };

export interface DeferAction {
  q: string;
  type: "defer";
}

export interface ReopenAction {
  q: string;
  type: "reopen";
}

export interface ThreadAction {
  q: string;
  type: "thread";
  text: string;
}

export interface ExploreAction {
  q: string;
  type: "explore";
}

export interface VisualFeedbackAction {
  type: "visual-feedback";
  text: string;
  subagent: boolean;
}

export interface VisualizeAction {
  type: "visualize";
  subagent: boolean;
}

export interface FinishAction {
  type: "finish";
  subagent?: boolean;
}

export type SendAction =
  | AnswerAction
  | DeferAction
  | ReopenAction
  | ThreadAction
  | ExploreAction
  | VisualFeedbackAction
  | VisualizeAction
  | FinishAction;
export type QuestionAction =
  | AnswerAction
  | DeferAction
  | ReopenAction
  | ThreadAction
  | ExploreAction;

export interface SendSuccess {
  ok: true;
  seq: number;
}

export type SendResponse = SendSuccess | { ok?: false; error?: string };

export interface PendingSend {
  seq: number;
  at: string;
  actions: SendAction[];
}

export interface LocalState {
  staged: Record<string, StagedEntry>;
  pending: PendingSend[];
  drafts: Record<string, Draft>;
  view: ViewMode;
  vfeedback: string[];
  subagent: boolean;
}

export interface SendGate {
  disabled: boolean;
  why: string;
}

export interface MainViewModel {
  s: StagedEntry;
  d: Draft;
  rec: Recommendation;
  lk: boolean;
  lv: ImportanceLevel | null;
  yours: boolean;
  pend: SendAction[];
  pendAnswer: AnswerAction | null;
  pendBits: Array<"defer" | "reopen">;
  exploring: boolean;
  gate: SendGate;
  hasOpts: boolean;
  picked: boolean;
}

export interface DiscussionViewModel {
  d: Draft;
  thread: ThreadMessage[];
  pendThread: ThreadAction[];
  stagedThread: string[];
  explore: ExploreResult | null;
  hasExplore: boolean;
  exploring: boolean;
  lk: boolean;
  countText: string;
  empty: boolean;
}

export interface RatingChip {
  cls: "g" | "x" | "p";
  name: string;
  rating: Exclude<Rating, "na">;
}

export interface OptionState {
  isRec: boolean;
  chosen: boolean;
  staged: boolean;
  pending: boolean;
}

export interface VisualizeControl {
  hidden: boolean;
  disabled: boolean;
  title: string;
  label: string;
  spin: boolean;
}

export interface Banner {
  cls: string;
  text: string;
}

export type Round = [round: number, questions: Question[]];
