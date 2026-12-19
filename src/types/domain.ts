export type Locale = "en" | "fa";

export type Direction = "ltr" | "rtl";

export type ThemeMode = "light" | "dark" | "system";

/** Canonical calendar date in Gregorian YYYY-MM-DD format (no time, no timezone offset). */
export type ISODateString = string;

/** Canonical UTC ISO-8601 timestamp (e.g. 2026-12-18T10:30:00.000Z). */
export type ISOTimestamp = string;

/** Local wall-clock time in 24h HH:mm format. */
export type TimeString = string;

export type TaskStatusKind = "todo" | "in_progress" | "done";

/** Default statuses use a preset so their labels follow the active locale. */
export type TaskStatusPreset = TaskStatusKind;

export interface TaskStatus {
  id: string;
  /** Null for workspace statuses used by tasks without a project. */
  projectId: string | null;
  /** Set on seeded statuses until the user renames them. */
  preset: TaskStatusPreset | null;
  name: string;
  color: AccentColor;
  kind: TaskStatusKind;
  order: number;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type ProjectStatus =
  | "not_started"
  | "active"
  | "on_hold"
  | "completed"
  | "archived";

export type AccentColor =
  | "indigo"
  | "teal"
  | "emerald"
  | "amber"
  | "rose"
  | "violet"
  | "slate";

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "weekdays";

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekdays?: number[];
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  /** Identifier of the task's status column. */
  status: string;
  /** Manual position inside its status column. */
  order: number;
  priority: TaskPriority;
  dueDate: ISODateString | null;
  scheduledTime: TimeString | null;
  projectId: string | null;
  tags: string[];
  subtasks: Subtask[];
  recurrence: RecurrenceRule | null;
  completedAt: ISOTimestamp | null;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: AccentColor;
  icon: string;
  status: ProjectStatus;
  startDate: ISODateString;
  deadline: ISODateString | null;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export type HabitFrequency =
  | { type: "daily" }
  | { type: "weekdays"; weekdays: number[] }
  | { type: "weekly_target"; targetPerWeek: number };

export interface Habit {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: AccentColor;
  frequency: HabitFrequency;
  archived: boolean;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface HabitCompletion {
  id: string;
  habitId: string;
  date: ISODateString;
  completedAt: ISOTimestamp;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  allDay: boolean;
  startDate: ISODateString;
  endDate: ISODateString;
  startTime: TimeString | null;
  endTime: TimeString | null;
  color: AccentColor;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  tags: string[];
  projectId: string | null;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Tag {
  id: string;
  name: string;
  color: AccentColor;
  createdAt: ISOTimestamp;
}

export type DashboardWidgetId =
  | "today_progress"
  | "today_tasks"
  | "upcoming"
  | "projects_overview"
  | "habit_summary"
  | "quick_actions";

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  visible: boolean;
  order: number;
}

export interface UserPreferences {
  locale: Locale;
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  dashboardLayout: DashboardWidgetConfig[];
}

export interface OrbitoDataset {
  tasks: Task[];
  projects: Project[];
  taskStatuses: TaskStatus[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
  calendarEvents: CalendarEvent[];
  notes: Note[];
  tags: Tag[];
}

export interface OrbitoBackup {
  app: "orbito";
  schemaVersion: number;
  exportedAt: ISOTimestamp;
  preferences: UserPreferences;
  data: OrbitoDataset;
}
