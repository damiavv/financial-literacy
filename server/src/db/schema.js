// The database design is described in docs/database.md. Only Member 1 changes this file.
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, sqliteTable, text, unique, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const ROLES = ['player', 'admin'];
export const STEPS = ['budget', 'care', 'event', 'result', 'finished'];
export const LOAN_STATUSES = ['active', 'paid'];
export const INVESTMENT_STATUSES = ['active', 'sold'];
export const EVENT_CATEGORIES = ['pet_emergency', 'player_expense', 'temptation', 'bonus'];
export const STATS = ['hunger', 'cleanliness', 'happiness', 'health'];
export const MONEY_TARGETS = ['unallocated', 'needs', 'wants', 'savings', 'investments', 'debt'];
export const TRANSACTION_TYPES = [
  'salary',
  'budget',
  'purchase',
  'event',
  'loan_taken',
  'loan_repayment',
  'investment_buy',
  'investment_sell',
  'investment_update',
];

const id = () => integer('id').primaryKey();
const time = (name) => integer(name, { mode: 'timestamp' });
const createdAt = () => time('created_at').notNull().$defaultFn(() => new Date());
const oneOf = (column, values) => sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(', '))})`;
const isStat = (column) => sql`${column} between 0 and 100`;
const isWeek = (column) => sql`${column} between 1 and 4`;

export const users = sqliteTable(
  'users',
  {
    id: id(),
    username: text('username').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ROLES }).notNull().default('player'),
    createdAt: createdAt(),
  },
  (t) => [
    check('users_role', oneOf(t.role, ROLES)),
    check('users_username_lowercase', sql`${t.username} = lower(${t.username})`),
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
  ],
);

const userId = () => integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' });

export const sessions = sqliteTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: createdAt(),
    expiresAt: time('expires_at').notNull(),
  },
  (t) => [index('sessions_user').on(t.userId)],
);

export const passwordResetTokens = sqliteTable(
  'password_reset_tokens',
  {
    id: id(),
    userId: userId(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: createdAt(),
    expiresAt: time('expires_at').notNull(),
    usedAt: time('used_at'),
  },
  (t) => [index('password_reset_tokens_user').on(t.userId)],
);

export const games = sqliteTable(
  'games',
  {
    id: id(),
    userId: userId(),
    currentMonth: integer('current_month').notNull().default(1),
    currentStep: text('current_step', { enum: STEPS }).notNull(),
    currentWeek: integer('current_week'),
    hunger: integer('hunger').notNull(),
    cleanliness: integer('cleanliness').notNull(),
    happiness: integer('happiness').notNull(),
    health: integer('health').notNull(),
    unallocatedSen: integer('unallocated_sen').notNull().default(0),
    needsSen: integer('needs_sen').notNull().default(0),
    wantsSen: integer('wants_sen').notNull().default(0),
    savingsSen: integer('savings_sen').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: time('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    index('games_user').on(t.userId),
    check('games_month', sql`${t.currentMonth} >= 1`),
    check('games_step', oneOf(t.currentStep, STEPS)),
    check(
      'games_week_only_in_care',
      sql`(${t.currentStep} = 'care' and ${t.currentWeek} is not null and ${isWeek(t.currentWeek)}) or (${t.currentStep} <> 'care' and ${t.currentWeek} is null)`,
    ),
    check('games_hunger', isStat(t.hunger)),
    check('games_cleanliness', isStat(t.cleanliness)),
    check('games_happiness', isStat(t.happiness)),
    check('games_health', isStat(t.health)),
    check('games_unallocated', sql`${t.unallocatedSen} >= 0`),
    check('games_needs', sql`${t.needsSen} >= 0`),
    check('games_wants', sql`${t.wantsSen} >= 0`),
    check('games_savings', sql`${t.savingsSen} >= 0`),
  ],
);

const gameId = () => integer('game_id').notNull().references(() => games.id, { onDelete: 'cascade' });

export const savingsGoals = sqliteTable(
  'savings_goals',
  {
    id: id(),
    gameId: gameId(),
    targetSen: integer('target_sen').notNull(),
    monthSet: integer('month_set').notNull(),
    monthReached: integer('month_reached'),
  },
  (t) => [
    index('savings_goals_game').on(t.gameId),
    uniqueIndex('savings_goals_one_unreached').on(t.gameId).where(sql`${t.monthReached} is null`),
    check('savings_goals_target', sql`${t.targetSen} > 0`),
  ],
);

// The snapshot columns stay empty until the month is closed.
export const monthlyRecords = sqliteTable(
  'monthly_records',
  {
    id: id(),
    gameId: gameId(),
    month: integer('month').notNull(),
    salarySen: integer('salary_sen'),
    repaymentSen: integer('repayment_sen'),
    spentNeedsSen: integer('spent_needs_sen'),
    spentWantsSen: integer('spent_wants_sen'),
    addedSavingsSen: integer('added_savings_sen'),
    investedSen: integer('invested_sen'),
    unallocatedSen: integer('unallocated_sen'),
    savingsSen: integer('savings_sen'),
    investmentsValueSen: integer('investments_value_sen'),
    debtOwedSen: integer('debt_owed_sen'),
    goalTargetSen: integer('goal_target_sen'),
    goalReached: integer('goal_reached', { mode: 'boolean' }),
    hunger: integer('hunger'),
    cleanliness: integer('cleanliness'),
    happiness: integer('happiness'),
    health: integer('health'),
    closedAt: time('closed_at'),
  },
  (t) => [
    unique('monthly_records_game_month').on(t.gameId, t.month),
    check('monthly_records_month', sql`${t.month} >= 1`),
  ],
);

const monthlyRecordId = () =>
  integer('monthly_record_id').notNull().references(() => monthlyRecords.id, { onDelete: 'cascade' });

export const loans = sqliteTable(
  'loans',
  {
    id: id(),
    gameId: gameId(),
    amountBorrowedSen: integer('amount_borrowed_sen').notNull(),
    amountOwedSen: integer('amount_owed_sen').notNull(),
    monthlyRepaymentSen: integer('monthly_repayment_sen').notNull(),
    monthTaken: integer('month_taken').notNull(),
    reason: text('reason').notNull(),
    status: text('status', { enum: LOAN_STATUSES }).notNull().default('active'),
  },
  (t) => [
    index('loans_game').on(t.gameId),
    check('loans_borrowed', sql`${t.amountBorrowedSen} > 0`),
    check('loans_owed', sql`${t.amountOwedSen} >= 0`),
    check('loans_repayment', sql`${t.monthlyRepaymentSen} > 0`),
    check('loans_status', oneOf(t.status, LOAN_STATUSES)),
    check('loans_paid_when_nothing_owed', sql`(${t.status} = 'paid') = (${t.amountOwedSen} = 0)`),
  ],
);

export const investments = sqliteTable(
  'investments',
  {
    id: id(),
    gameId: gameId(),
    optionKey: text('option_key').notNull(),
    amountInvestedSen: integer('amount_invested_sen').notNull(),
    currentValueSen: integer('current_value_sen').notNull(),
    monthStarted: integer('month_started').notNull(),
    status: text('status', { enum: INVESTMENT_STATUSES }).notNull().default('active'),
    monthSold: integer('month_sold'),
    saleValueSen: integer('sale_value_sen'),
  },
  (t) => [
    index('investments_game').on(t.gameId),
    check('investments_invested', sql`${t.amountInvestedSen} > 0`),
    check('investments_value', sql`${t.currentValueSen} >= 0`),
    check('investments_status', oneOf(t.status, INVESTMENT_STATUSES)),
    check(
      'investments_sold_details',
      sql`(${t.status} = 'sold') = (${t.monthSold} is not null) and (${t.status} = 'sold') = (${t.saleValueSen} is not null)`,
    ),
  ],
);

export const events = sqliteTable(
  'events',
  {
    id: id(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: text('category', { enum: EVENT_CATEGORIES }).notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: createdAt(),
    updatedAt: time('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    check('events_category', oneOf(t.category, EVENT_CATEGORIES)),
    check('events_is_active', sql`${t.isActive} in (0, 1)`),
  ],
);

export const eventChoices = sqliteTable(
  'event_choices',
  {
    id: id(),
    eventId: integer('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    label: text('label').notNull(),
    effects: text('effects', { mode: 'json' }).notNull(),
    resultText: text('result_text').notNull(),
    lesson: text('lesson').notNull(),
  },
  (t) => [
    unique('event_choices_event_position').on(t.eventId, t.position),
    unique('event_choices_event_id').on(t.eventId, t.id),
    check('event_choices_position', sql`${t.position} between 1 and 3`),
    check('event_choices_effects_json', sql`json_valid(${t.effects})`),
  ],
);

export const eventHistory = sqliteTable(
  'event_history',
  {
    id: id(),
    gameId: gameId(),
    monthlyRecordId: monthlyRecordId().unique(),
    eventId: integer('event_id').notNull().references(() => events.id, { onDelete: 'restrict' }),
    choiceId: integer('choice_id'),
    chosenAt: time('chosen_at'),
  },
  (t) => [
    index('event_history_game').on(t.gameId),
    // Uses both columns, so the choice must belong to this event.
    foreignKey({
      name: 'event_history_choice_of_event',
      columns: [t.eventId, t.choiceId],
      foreignColumns: [eventChoices.eventId, eventChoices.id],
    }).onDelete('restrict'),
    check('event_history_chosen', sql`(${t.choiceId} is null) = (${t.chosenAt} is null)`),
  ],
);

export const transactions = sqliteTable(
  'transactions',
  {
    id: id(),
    gameId: gameId(),
    monthlyRecordId: monthlyRecordId(),
    week: integer('week'),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    target: text('target', { enum: MONEY_TARGETS }).notNull(),
    changeSen: integer('change_sen').notNull(),
    reason: text('reason').notNull(),
    itemKey: text('item_key'),
    loanId: integer('loan_id').references(() => loans.id, { onDelete: 'cascade' }),
    investmentId: integer('investment_id').references(() => investments.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('transactions_game').on(t.gameId),
    index('transactions_month').on(t.monthlyRecordId),
    check('transactions_week', isWeek(t.week)),
    check('transactions_type', oneOf(t.type, TRANSACTION_TYPES)),
    check('transactions_target', oneOf(t.target, MONEY_TARGETS)),
    check('transactions_change', sql`${t.changeSen} <> 0`),
  ],
);

export const statChanges = sqliteTable(
  'stat_changes',
  {
    id: id(),
    gameId: gameId(),
    monthlyRecordId: monthlyRecordId(),
    week: integer('week'),
    stat: text('stat', { enum: STATS }).notNull(),
    change: integer('change').notNull(),
    reason: text('reason').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('stat_changes_game').on(t.gameId),
    index('stat_changes_month').on(t.monthlyRecordId),
    check('stat_changes_week', isWeek(t.week)),
    check('stat_changes_stat', oneOf(t.stat, STATS)),
    check('stat_changes_change', sql`${t.change} <> 0`),
  ],
);
