CREATE TABLE `event_choices` (
	`id` integer PRIMARY KEY NOT NULL,
	`event_id` integer NOT NULL,
	`position` integer NOT NULL,
	`label` text NOT NULL,
	`effects` text NOT NULL,
	`result_text` text NOT NULL,
	`lesson` text NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "event_choices_position" CHECK("event_choices"."position" between 1 and 3),
	CONSTRAINT "event_choices_effects_json" CHECK(json_valid("event_choices"."effects"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `event_choices_event_position` ON `event_choices` (`event_id`,`position`);--> statement-breakpoint
CREATE UNIQUE INDEX `event_choices_event_id` ON `event_choices` (`event_id`,`id`);--> statement-breakpoint
CREATE TABLE `event_history` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`monthly_record_id` integer NOT NULL,
	`event_id` integer NOT NULL,
	`choice_id` integer,
	`chosen_at` integer,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`monthly_record_id`) REFERENCES `monthly_records`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`event_id`,`choice_id`) REFERENCES `event_choices`(`event_id`,`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "event_history_chosen" CHECK(("event_history"."choice_id" is null) = ("event_history"."chosen_at" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `event_history_monthly_record_id_unique` ON `event_history` (`monthly_record_id`);--> statement-breakpoint
CREATE INDEX `event_history_game` ON `event_history` (`game_id`);--> statement-breakpoint
CREATE TABLE `events` (
	`id` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`category` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "events_category" CHECK("events"."category" in ('pet_emergency', 'player_expense', 'temptation', 'bonus')),
	CONSTRAINT "events_is_active" CHECK("events"."is_active" in (0, 1))
);
--> statement-breakpoint
CREATE TABLE `games` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`current_month` integer DEFAULT 1 NOT NULL,
	`current_step` text NOT NULL,
	`current_week` integer,
	`hunger` integer NOT NULL,
	`cleanliness` integer NOT NULL,
	`happiness` integer NOT NULL,
	`health` integer NOT NULL,
	`unallocated_sen` integer DEFAULT 0 NOT NULL,
	`needs_sen` integer DEFAULT 0 NOT NULL,
	`wants_sen` integer DEFAULT 0 NOT NULL,
	`savings_sen` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "games_month" CHECK("games"."current_month" >= 1),
	CONSTRAINT "games_step" CHECK("games"."current_step" in ('budget', 'care', 'event', 'result', 'finished')),
	CONSTRAINT "games_week_only_in_care" CHECK(("games"."current_step" = 'care' and "games"."current_week" is not null and "games"."current_week" between 1 and 4) or ("games"."current_step" <> 'care' and "games"."current_week" is null)),
	CONSTRAINT "games_hunger" CHECK("games"."hunger" between 0 and 100),
	CONSTRAINT "games_cleanliness" CHECK("games"."cleanliness" between 0 and 100),
	CONSTRAINT "games_happiness" CHECK("games"."happiness" between 0 and 100),
	CONSTRAINT "games_health" CHECK("games"."health" between 0 and 100),
	CONSTRAINT "games_unallocated" CHECK("games"."unallocated_sen" >= 0),
	CONSTRAINT "games_needs" CHECK("games"."needs_sen" >= 0),
	CONSTRAINT "games_wants" CHECK("games"."wants_sen" >= 0),
	CONSTRAINT "games_savings" CHECK("games"."savings_sen" >= 0)
);
--> statement-breakpoint
CREATE INDEX `games_user` ON `games` (`user_id`);--> statement-breakpoint
CREATE TABLE `investments` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`option_key` text NOT NULL,
	`amount_invested_sen` integer NOT NULL,
	`current_value_sen` integer NOT NULL,
	`month_started` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`month_sold` integer,
	`sale_value_sen` integer,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "investments_invested" CHECK("investments"."amount_invested_sen" > 0),
	CONSTRAINT "investments_value" CHECK("investments"."current_value_sen" >= 0),
	CONSTRAINT "investments_status" CHECK("investments"."status" in ('active', 'sold')),
	CONSTRAINT "investments_sold_details" CHECK(("investments"."status" = 'sold') = ("investments"."month_sold" is not null) and ("investments"."status" = 'sold') = ("investments"."sale_value_sen" is not null))
);
--> statement-breakpoint
CREATE INDEX `investments_game` ON `investments` (`game_id`);--> statement-breakpoint
CREATE TABLE `loans` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`amount_borrowed_sen` integer NOT NULL,
	`amount_owed_sen` integer NOT NULL,
	`monthly_repayment_sen` integer NOT NULL,
	`month_taken` integer NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "loans_borrowed" CHECK("loans"."amount_borrowed_sen" > 0),
	CONSTRAINT "loans_owed" CHECK("loans"."amount_owed_sen" >= 0),
	CONSTRAINT "loans_repayment" CHECK("loans"."monthly_repayment_sen" > 0),
	CONSTRAINT "loans_status" CHECK("loans"."status" in ('active', 'paid')),
	CONSTRAINT "loans_paid_when_nothing_owed" CHECK(("loans"."status" = 'paid') = ("loans"."amount_owed_sen" = 0))
);
--> statement-breakpoint
CREATE INDEX `loans_game` ON `loans` (`game_id`);--> statement-breakpoint
CREATE TABLE `monthly_records` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`month` integer NOT NULL,
	`salary_sen` integer,
	`repayment_sen` integer,
	`spent_needs_sen` integer,
	`spent_wants_sen` integer,
	`added_savings_sen` integer,
	`invested_sen` integer,
	`unallocated_sen` integer,
	`savings_sen` integer,
	`investments_value_sen` integer,
	`debt_owed_sen` integer,
	`goal_target_sen` integer,
	`goal_reached` integer,
	`hunger` integer,
	`cleanliness` integer,
	`happiness` integer,
	`health` integer,
	`closed_at` integer,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "monthly_records_month" CHECK("monthly_records"."month" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `monthly_records_game_month` ON `monthly_records` (`game_id`,`month`);--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `password_reset_tokens_token_hash_unique` ON `password_reset_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_user` ON `password_reset_tokens` (`user_id`);--> statement-breakpoint
CREATE TABLE `savings_goals` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`target_sen` integer NOT NULL,
	`month_set` integer NOT NULL,
	`month_reached` integer,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "savings_goals_target" CHECK("savings_goals"."target_sen" > 0)
);
--> statement-breakpoint
CREATE INDEX `savings_goals_game` ON `savings_goals` (`game_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `savings_goals_one_unreached` ON `savings_goals` (`game_id`) WHERE "savings_goals"."month_reached" is null;--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`token_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `stat_changes` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`monthly_record_id` integer NOT NULL,
	`week` integer,
	`stat` text NOT NULL,
	`change` integer NOT NULL,
	`reason` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`monthly_record_id`) REFERENCES `monthly_records`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "stat_changes_week" CHECK("stat_changes"."week" between 1 and 4),
	CONSTRAINT "stat_changes_stat" CHECK("stat_changes"."stat" in ('hunger', 'cleanliness', 'happiness', 'health')),
	CONSTRAINT "stat_changes_change" CHECK("stat_changes"."change" <> 0)
);
--> statement-breakpoint
CREATE INDEX `stat_changes_game` ON `stat_changes` (`game_id`);--> statement-breakpoint
CREATE INDEX `stat_changes_month` ON `stat_changes` (`monthly_record_id`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY NOT NULL,
	`game_id` integer NOT NULL,
	`monthly_record_id` integer NOT NULL,
	`week` integer,
	`type` text NOT NULL,
	`target` text NOT NULL,
	`change_sen` integer NOT NULL,
	`reason` text NOT NULL,
	`item_key` text,
	`loan_id` integer,
	`investment_id` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`monthly_record_id`) REFERENCES `monthly_records`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`loan_id`) REFERENCES `loans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`investment_id`) REFERENCES `investments`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "transactions_week" CHECK("transactions"."week" between 1 and 4),
	CONSTRAINT "transactions_type" CHECK("transactions"."type" in ('salary', 'budget', 'purchase', 'event', 'loan_taken', 'loan_repayment', 'investment_buy', 'investment_sell', 'investment_update')),
	CONSTRAINT "transactions_target" CHECK("transactions"."target" in ('unallocated', 'needs', 'wants', 'savings', 'investments', 'debt')),
	CONSTRAINT "transactions_change" CHECK("transactions"."change_sen" <> 0)
);
--> statement-breakpoint
CREATE INDEX `transactions_game` ON `transactions` (`game_id`);--> statement-breakpoint
CREATE INDEX `transactions_month` ON `transactions` (`monthly_record_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'player' NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "users_role" CHECK("users"."role" in ('player', 'admin')),
	CONSTRAINT "users_username_lowercase" CHECK("users"."username" = lower("users"."username")),
	CONSTRAINT "users_email_lowercase" CHECK("users"."email" = lower("users"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);