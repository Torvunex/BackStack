import {
    pgTable,
    uuid,
    varchar,
    text,
    integer,
    boolean,
    timestamp,
    date,
    uniqueIndex,
} from "drizzle-orm/pg-core";

// 1. Users & Preferences
export const users = pgTable("users", {
    id: uuid("id").defaultRandom().primaryKey(),
    username: varchar("username", { length: 32 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: varchar("display_name", { length: 80 }).notNull(),
    bio: text("bio").default("").notNull(),
    githubUrl: text("github_url"),
    timezone: varchar("timezone", { length: 64 }).default("Asia/Dhaka").notNull(),
    xp: integer("xp").default(0).notNull(),
    preferredLang: varchar("preferred_lang", { length: 2 }).default("en").notNull(),
    preferredTheme: varchar("preferred_theme", { length: 8 }).default("beige").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. Secure Server-Side Sessions (store HASH of session token, never raw token)
export const sessions = pgTable("sessions", {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 3. Course & Lesson Progress (Point #2 & #8)
export const lessonProgress = pgTable(
    "lesson_progress",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        trackSlug: varchar("track_slug", { length: 80 }).notNull(),
        lessonSlug: varchar("lesson_slug", { length: 120 }).notNull(),
        completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("lesson_progress_user_lesson_idx").on(table.userId, table.lessonSlug),
    ]
);

// 4. Challenge Submissions (Point #6)
export const challengeSubmissions = pgTable("challenge_submissions", {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    challengeSlug: varchar("challenge_slug", { length: 120 }).notNull(),
    code: text("code").notNull(),
    passed: boolean("passed").default(false).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
});

// 5. GitHub-Style Streak Calendar (Point #5)
export const dailyActivities = pgTable(
    "daily_activities",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        activityDate: date("activity_date").notNull(), // YYYY-MM-DD in user's timezone
        actionsCount: integer("actions_count").default(1).notNull(),
    },
    (table) => [
        uniqueIndex("daily_activity_user_date_idx").on(table.userId, table.activityDate),
    ]
);

// 6. User Portfolio Projects (Point #5)
export const projects = pgTable("projects", {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 120 }).notNull(),
    description: text("description").notNull(),
    repoUrl: text("repo_url"),
    techStack: text("tech_stack").array().default([]).notNull(),
    isPublic: boolean("is_public").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});