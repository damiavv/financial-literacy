// Checks a life event against the rules in docs/member4-events.md, section 6.
// Used for the seed data and whenever an admin saves an event. No database or HTTP here.
import { EVENT_LIMITS as LIMITS } from '../config/events.js';
import { EVENT_CATEGORIES, STATS } from '../db/schema.js';

const MONEY_TARGETS = ['unallocated', 'needs', 'wants', 'savings'];
const PAYING_TARGETS = ['needs', 'wants', 'savings'];

const isText = (value, maxLength) =>
  typeof value === 'string' && value.trim() !== '' && value.length <= maxLength;

const isWholeNumber = (value) => Number.isSafeInteger(value) && value !== 0;

// A free choice costs no money and takes no loan, so it is always available.
export function isFreeChoice(choice) {
  return (choice.effects ?? []).every(
    (effect) => effect.action === undefined && !(MONEY_TARGETS.includes(effect.target) && effect.change < 0),
  );
}

function checkEffects(effects, field, problems) {
  const problem = (message) => problems.push({ field, message });

  if (!Array.isArray(effects)) {
    problem('Effects must be a list.');
    return;
  }
  if (effects.length > LIMITS.maxEffectsPerChoice) {
    problem(`A choice can have at most ${LIMITS.maxEffectsPerChoice} effects.`);
  }

  let loanIndex = -1;
  effects.forEach((effect, index) => {
    const at = `Effect ${index + 1}`;
    if (!isText(effect?.reason, LIMITS.reasonLength)) {
      problem(`${at} needs a reason of 1-${LIMITS.reasonLength} characters.`);
    }

    if (effect?.action !== undefined) {
      if (effect.action !== 'take_loan') {
        problem(`${at}: the only action an event can use is take_loan.`);
      } else if (loanIndex !== -1) {
        problem('A choice can take only one loan.');
      } else if (!Number.isSafeInteger(effect.amount_sen) || effect.amount_sen <= 0 || effect.amount_sen > -LIMITS.minMoneyChangeSen) {
        problem(`${at}: the loan amount must be a whole number of sen from 1 to ${-LIMITS.minMoneyChangeSen}.`);
      } else {
        loanIndex = index;
      }
      return;
    }

    const isMoney = MONEY_TARGETS.includes(effect?.target);
    if (!isMoney && !STATS.includes(effect?.target)) {
      problem(`${at}: unknown target "${effect?.target}".`);
      return;
    }
    if (!isWholeNumber(effect.change)) {
      problem(`${at}: the change must be a whole number other than 0.`);
      return;
    }
    if (isMoney) {
      if (effect.change < LIMITS.minMoneyChangeSen || effect.change > LIMITS.maxMoneyChangeSen) {
        problem(`${at}: money changes must be from ${LIMITS.minMoneyChangeSen} to ${LIMITS.maxMoneyChangeSen} sen.`);
      }
      // Events happen after budgeting, so there is never unallocated money to take.
      if (effect.target === 'unallocated' && effect.change < 0) {
        problem(`${at}: unallocated money can only go up (a bonus).`);
      }
    } else if (effect.change < LIMITS.minStatChange || effect.change > LIMITS.maxStatChange) {
      problem(`${at}: stat changes must be from ${LIMITS.minStatChange} to ${LIMITS.maxStatChange}.`);
    }
  });

  // The loan puts its money into Needs, so the same amount must then be paid out of Needs.
  // Balances are checked effect by effect, so the loan must come first.
  if (loanIndex !== -1) {
    const amount = effects[loanIndex].amount_sen;
    const paysAfter = effects
      .slice(loanIndex + 1)
      .some((effect) => effect?.target === 'needs' && effect.change === -amount);
    if (!paysAfter) {
      problem('A loan must be followed by a Needs cost of the same amount.');
    }
    const paysElsewhere = effects.some(
      (effect) => PAYING_TARGETS.includes(effect?.target) && effect.target !== 'needs' && effect.change < 0,
    );
    if (paysElsewhere) {
      problem('A loan choice cannot also take money from Wants or Savings.');
    }
  }
}

// Returns a list of { field, message }. An empty list means the event is valid.
export function validateEvent(event) {
  const problems = [];
  const problem = (field, message) => problems.push({ field, message });

  if (!isText(event?.title, LIMITS.titleLength)) {
    problem('title', `The title must be 1-${LIMITS.titleLength} characters.`);
  }
  if (!isText(event?.description, LIMITS.descriptionLength)) {
    problem('description', `The description must be 1-${LIMITS.descriptionLength} characters.`);
  }
  if (!EVENT_CATEGORIES.includes(event?.category)) {
    problem('category', `The category must be one of: ${EVENT_CATEGORIES.join(', ')}.`);
  }

  const choices = event?.choices;
  if (!Array.isArray(choices) || choices.length !== 3) {
    problem('choices', 'An event must have exactly three choices.');
    return problems;
  }

  const positions = choices.map((choice) => choice?.position).sort();
  if (positions.join() !== '1,2,3') {
    problem('choices', 'The choices must be in positions 1, 2 and 3, once each.');
  }

  choices.forEach((choice, index) => {
    const field = `choices[${index}]`;
    if (!isText(choice?.label, LIMITS.labelLength)) {
      problem(`${field}.label`, `The label must be 1-${LIMITS.labelLength} characters.`);
    }
    if (!isText(choice?.resultText, LIMITS.resultTextLength)) {
      problem(`${field}.resultText`, `The result text must be 1-${LIMITS.resultTextLength} characters.`);
    }
    if (!isText(choice?.lesson, LIMITS.lessonLength)) {
      problem(`${field}.lesson`, `The lesson must be 1-${LIMITS.lessonLength} characters.`);
    }
    checkEffects(choice?.effects, `${field}.effects`, problems);
  });

  if (!choices.some((choice) => choice && isFreeChoice(choice))) {
    problem('choices', 'At least one choice must be free: no money taken and no loan.');
  }

  return problems;
}
