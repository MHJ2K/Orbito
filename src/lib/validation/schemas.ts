import { z } from "zod";

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm 24-hour time");

export const isoTimestampSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Expected valid ISO timestamp",
  });

export const localeSchema = z.enum(["en", "fa"]);
export const themeModeSchema = z.enum(["light", "dark", "system"]);
export const accentColorSchema = z.enum([
  "indigo",
  "teal",
  "emerald",
  "amber",
  "rose",
  "violet",
  "slate",
]);

export const taskStatusKindSchema = z.enum(["todo", "in_progress", "done"]);
export const taskStatusPresetSchema = taskStatusKindSchema;
export const taskStatusSchema = z.object({
  id: z.string().min(1).max(160),
  projectId: z.string().min(1).nullable(),
  preset: taskStatusPresetSchema.nullable(),
  name: z.string().trim().min(1).max(60),
  color: accentColorSchema,
  kind: taskStatusKindSchema,
  order: z.number().int().min(0).max(10000),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);
export const projectStatusSchema = z.enum([
  "not_started",
  "active",
  "on_hold",
  "completed",
  "archived",
]);

export const recurrenceRuleSchema = z.object({
  frequency: z.enum(["daily", "weekly", "monthly", "weekdays"]),
  interval: z.number().int().min(1).max(365),
  weekdays: z.array(z.number().int().min(0).max(6)).optional(),
});

export const subtaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  completed: z.boolean(),
});

export const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(300),
  description: z.string().max(5000),
  status: z.string().min(1).max(160),
  order: z.number().int().min(0).max(1000000),
  priority: taskPrioritySchema,
  dueDate: isoDateSchema.nullable(),
  scheduledTime: timeStringSchema.nullable(),
  projectId: z.string().min(1).nullable(),
  tags: z.array(z.string().trim().min(1).max(50)).max(20),
  subtasks: z.array(subtaskSchema).max(50),
  recurrence: recurrenceRuleSchema.nullable(),
  completedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

/** Schema version 1 stored a fixed status union and had no manual board order. */
export const legacyTaskSchema = taskSchema.extend({
  status: taskStatusKindSchema,
  order: z.number().int().min(0).optional(),
});

export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  description: z.string().max(2000),
  color: accentColorSchema,
  icon: z.string().min(1).max(40),
  status: projectStatusSchema,
  startDate: isoDateSchema,
  deadline: isoDateSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

export const habitFrequencySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("daily") }),
  z.object({
    type: z.literal("weekdays"),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  }),
  z.object({
    type: z.literal("weekly_target"),
    targetPerWeek: z.number().int().min(1).max(7),
  }),
]);

export const habitSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  description: z.string().max(1000),
  icon: z.string().min(1).max(40),
  color: accentColorSchema,
  frequency: habitFrequencySchema,
  archived: z.boolean(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

export const habitCompletionSchema = z.object({
  id: z.string().min(1),
  habitId: z.string().min(1),
  date: isoDateSchema,
  completedAt: isoTimestampSchema,
});

export const calendarEventSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(1).max(200),
    description: z.string().max(3000),
    allDay: z.boolean(),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    startTime: timeStringSchema.nullable(),
    endTime: timeStringSchema.nullable(),
    color: accentColorSchema,
    createdAt: isoTimestampSchema,
    updatedAt: isoTimestampSchema,
  })
  .superRefine((event, ctx) => {
    if (event.endDate < event.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be on or after the start date.",
      });
    }

    if (
      !event.allDay &&
      event.startDate === event.endDate &&
      event.startTime !== null &&
      event.endTime !== null &&
      event.endTime <= event.startTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "End time must be after start time on the same day.",
      });
    }
  });

export const noteSchema = z.object({
  id: z.string().min(1),
  title: z.string().max(300),
  content: z.string().max(100000),
  pinned: z.boolean(),
  tags: z.array(z.string().trim().min(1).max(50)).max(20),
  projectId: z.string().min(1).nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});

export const tagSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(50),
  color: accentColorSchema,
  createdAt: isoTimestampSchema,
});

export const dashboardWidgetIdSchema = z.enum([
  "today_progress",
  "today_tasks",
  "upcoming",
  "projects_overview",
  "habit_summary",
  "quick_actions",
]);

export const dashboardWidgetConfigSchema = z.object({
  id: dashboardWidgetIdSchema,
  visible: z.boolean(),
  order: z.number().int().min(0).max(20),
});

export const userPreferencesSchema = z.object({
  locale: localeSchema,
  theme: themeModeSchema,
  sidebarCollapsed: z.boolean(),
  dashboardLayout: z.array(dashboardWidgetConfigSchema),
});

export const orbitoDatasetSchema = z.object({
  tasks: z.array(taskSchema),
  projects: z.array(projectSchema),
  taskStatuses: z.array(taskStatusSchema),
  habits: z.array(habitSchema),
  habitCompletions: z.array(habitCompletionSchema),
  calendarEvents: z.array(calendarEventSchema),
  notes: z.array(noteSchema),
  tags: z.array(tagSchema),
});

export const orbitoBackupSchema = z.object({
  app: z.literal("orbito"),
  schemaVersion: z.number().int().min(1).max(100),
  exportedAt: isoTimestampSchema,
  preferences: userPreferencesSchema,
  data: orbitoDatasetSchema,
});

const legacyOrbitoDatasetSchema = z.object({
  tasks: z.array(legacyTaskSchema),
  projects: z.array(projectSchema),
  habits: z.array(habitSchema),
  habitCompletions: z.array(habitCompletionSchema),
  calendarEvents: z.array(calendarEventSchema),
  notes: z.array(noteSchema),
  tags: z.array(tagSchema),
});

export const legacyOrbitoBackupSchema = z.object({
  app: z.literal("orbito"),
  schemaVersion: z.literal(1),
  exportedAt: isoTimestampSchema,
  preferences: userPreferencesSchema,
  data: legacyOrbitoDatasetSchema,
});
