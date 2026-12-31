// The 20 life events. The seed script loads them into the events and event_choices tables;
// after that, admins edit them in the database.
// Written from docs/member4-events.md, section 2. Every amount is in sen (RM80 = 8000).
// TODO: placeholder. Amounts and stat changes are sized for the placeholder salary of RM1,000.
//
// Effects follow docs/update-function.md, with one difference: a loan is stored as
// { action: 'take_loan', amount_sen, reason } and turned into Member 3's full takeLoan
// action when the player chooses it. A loan always comes before the cost it pays for.

const money = (target, change, reason) => ({ target, change, reason });
const stat = (target, change, reason) => ({ target, change, reason });
const loan = (amountSen, reason) => ({ action: 'take_loan', amount_sen: amountSen, reason });

export const EVENTS = [
  // ---------- Pet emergencies ----------
  {
    title: 'Your tiger is sick',
    description: "Your tiger is sneezing and won't eat. The vet says treatment costs RM80.",
    category: 'pet_emergency',
    choices: [
      {
        position: 1,
        label: 'Pay the vet from savings',
        effects: [money('savings', -8000, 'Paid the vet from savings'), stat('health', -10, 'Treated early')],
        resultText: 'Treated early, so your tiger bounces back fast.',
        lesson: 'An emergency fund turns a scary surprise into a small bump.',
      },
      {
        position: 2,
        label: 'Borrow to pay the vet',
        effects: [
          loan(8000, 'Borrowed for the vet'),
          money('needs', -8000, 'Paid the vet with the loan'),
          stat('health', -10, 'Treated early'),
        ],
        resultText: 'Your tiger is treated, and you will repay the loan over 3 months.',
        lesson: 'Borrowing helps in a pinch, but it costs extra.',
      },
      {
        position: 3,
        label: 'Wait and care at home',
        effects: [stat('health', -55, 'The sickness was not treated')],
        resultText: 'Your tiger gets sick and needs a few weeks of good food and baths to recover.',
        lesson: 'Saving a little each month means next time you can pay for care straight away.',
      },
    ],
  },
  {
    title: 'Hurt paw',
    description: 'Your tiger slipped while playing and is limping. The clinic charges RM50.',
    category: 'pet_emergency',
    choices: [
      {
        position: 1,
        label: 'Go to the clinic',
        effects: [money('savings', -5000, 'Paid the clinic from savings'), stat('health', -5, 'A small injury, treated quickly')],
        resultText: 'The paw is bandaged and heals quickly.',
        lesson: 'Small emergencies are what savings are for.',
      },
      {
        position: 2,
        label: 'Borrow for the clinic',
        effects: [
          loan(5000, 'Borrowed for the clinic'),
          money('needs', -5000, 'Paid the clinic with the loan'),
          stat('health', -5, 'A small injury, treated quickly'),
        ],
        resultText: 'The paw heals, and the loan is repaid over 3 months.',
        lesson: "A loan solves today's problem but takes from future months.",
      },
      {
        position: 3,
        label: 'Rest at home',
        effects: [
          stat('health', -20, 'The paw healed slowly without treatment'),
          stat('happiness', -10, 'Bored indoors while resting'),
        ],
        resultText: 'The paw heals slowly and your tiger is bored indoors.',
        lesson: 'Free options often cost time and comfort instead of money.',
      },
    ],
  },
  {
    title: 'Fleas!',
    description: 'Your tiger keeps scratching. A flea treatment costs RM40.',
    category: 'pet_emergency',
    choices: [
      {
        position: 1,
        label: 'Buy the flea treatment',
        effects: [money('savings', -4000, 'Bought a flea treatment from savings'), stat('cleanliness', 10, 'The fleas are gone')],
        resultText: 'The fleas are gone in a day.',
        lesson: 'Spending a little early can stop a problem from growing.',
      },
      {
        position: 2,
        label: 'Borrow for the treatment',
        effects: [
          loan(4000, 'Borrowed for a flea treatment'),
          money('needs', -4000, 'Paid for the flea treatment with the loan'),
          stat('cleanliness', 10, 'The fleas are gone'),
        ],
        resultText: 'Fleas gone, and a loan to repay.',
        lesson: "Even small loans add a fee, so they're best for things you can't put off.",
      },
      {
        position: 3,
        label: 'Comb them out yourself',
        effects: [
          stat('cleanliness', -15, 'Fleas took days to comb out'),
          stat('happiness', -10, 'Your tiger hated all that combing'),
        ],
        resultText: 'It works, slowly, and your tiger is grumpy.',
        lesson: 'Doing it yourself saves money but takes effort.',
      },
    ],
  },
  {
    title: "The neighbour's flowerpot",
    description: "Your tiger knocked over the neighbour's flowerpot. A new one costs RM40.",
    category: 'pet_emergency',
    choices: [
      {
        position: 1,
        label: 'Pay from your fun money',
        effects: [money('wants', -4000, "Paid for the neighbour's flowerpot from Wants")],
        resultText: 'The neighbour is happy, and your savings are untouched.',
        lesson: 'Fun money can cover small surprises too.',
      },
      {
        position: 2,
        label: 'Pay from savings',
        effects: [money('savings', -4000, "Paid for the neighbour's flowerpot from savings")],
        resultText: 'Sorted quickly.',
        lesson: "That's what an emergency fund is for, so remember to top it up.",
      },
      {
        position: 3,
        label: 'Help in their garden instead',
        effects: [stat('cleanliness', -15, 'Your tiger got muddy in the garden')],
        resultText: 'You spend Saturday digging, and your tiger gets very muddy.',
        lesson: 'Sometimes you can pay with time instead of money.',
      },
    ],
  },
  {
    title: 'Vaccination reminder',
    description: "The clinic reminds you that your tiger's yearly vaccine is due. It costs RM60.",
    category: 'pet_emergency',
    choices: [
      {
        position: 1,
        label: 'Book the vaccine',
        effects: [money('savings', -6000, 'Paid for the vaccine from savings'), stat('health', 10, 'Vaccinated and protected')],
        resultText: 'Quick and easy.',
        lesson: 'Costs you know are coming are easier when you save for them ahead.',
      },
      {
        position: 2,
        label: 'Go to the free community vaccine day',
        effects: [
          stat('health', 10, 'Vaccinated and protected'),
          stat('happiness', -10, 'A long, noisy queue'),
        ],
        resultText: 'Free, but the queue was long and noisy.',
        lesson: "It's worth looking for free or cheaper options before you pay.",
      },
      {
        position: 3,
        label: 'Skip it this year',
        effects: [stat('health', -10, 'Missed the yearly vaccine')],
        resultText: 'Your tiger is a little less protected.',
        lesson: 'Skipping prevention can lead to bigger bills later.',
      },
    ],
  },

  // ---------- Player expenses ----------
  {
    title: 'Cracked phone screen',
    description: 'You dropped your phone and the screen cracked. Repair costs RM150.',
    category: 'player_expense',
    choices: [
      {
        position: 1,
        label: 'Repair it from savings',
        effects: [money('savings', -15000, 'Repaired your phone from savings')],
        resultText: 'Good as new.',
        lesson: 'Savings let you fix things without stress.',
      },
      {
        position: 2,
        label: 'Borrow for the repair',
        effects: [loan(15000, 'Borrowed for a phone repair'), money('needs', -15000, 'Paid for the phone repair with the loan')],
        resultText: 'Fixed, with 3 repayments ahead.',
        lesson: 'Before borrowing, ask: can this wait?',
      },
      {
        position: 3,
        label: 'Keep using it carefully',
        effects: [stat('happiness', -5, 'Living with a cracked screen')],
        resultText: 'It still works, just not as nicely.',
        lesson: 'Not every problem needs fixing right away.',
      },
    ],
  },
  {
    title: 'Bicycle breaks down',
    description: "Your bicycle's chain snapped. The repair is RM100.",
    category: 'player_expense',
    choices: [
      {
        position: 1,
        label: 'Fix it from savings',
        effects: [money('savings', -10000, 'Repaired your bicycle from savings')],
        resultText: 'Back on the road.',
        lesson: 'An emergency fund keeps daily life running smoothly.',
      },
      {
        position: 2,
        label: 'Borrow for the repair',
        effects: [loan(10000, 'Borrowed for a bicycle repair'), money('needs', -10000, 'Paid for the bicycle repair with the loan')],
        resultText: 'Fixed, with repayments for 3 months.',
        lesson: "Loans make next month's budget tighter.",
      },
      {
        position: 3,
        label: 'Walk and take the bus',
        effects: [
          stat('happiness', -10, 'Longer trips meant less playtime'),
          stat('cleanliness', -5, 'Less time for baths'),
        ],
        resultText: 'Longer trips mean less playtime with your tiger.',
        lesson: 'Free choices can still cost you time.',
      },
    ],
  },
  {
    title: 'Leaking pipe',
    description: 'A pipe under the sink is leaking. A plumber charges RM70.',
    category: 'player_expense',
    choices: [
      {
        position: 1,
        label: 'Call the plumber',
        effects: [money('savings', -7000, 'Paid the plumber from savings')],
        resultText: 'Fixed properly in an hour.',
        lesson: 'Home repairs are a common reason to keep savings.',
      },
      {
        position: 2,
        label: 'Borrow for the plumber',
        effects: [loan(7000, 'Borrowed for the plumber'), money('needs', -7000, 'Paid the plumber with the loan')],
        resultText: 'Fixed, with a loan to repay.',
        lesson: 'Borrowing for repairs is fine sometimes, but savings cost nothing extra.',
      },
      {
        position: 3,
        label: 'Fix it yourself',
        effects: [
          stat('cleanliness', -15, 'The floor got wet and messy'),
          stat('happiness', -5, 'A whole weekend spent fixing the pipe'),
        ],
        resultText: 'It took all weekend, and the floor got wet and messy.',
        lesson: "DIY saves money if you're ready for the effort.",
      },
    ],
  },
  {
    title: 'Course book needed',
    description: 'Your class needs a new book. A new copy costs RM60.',
    category: 'player_expense',
    choices: [
      {
        position: 1,
        label: 'Buy it new',
        effects: [money('savings', -6000, 'Bought a new course book from savings')],
        resultText: 'Fresh and clean.',
        lesson: 'Planned expenses are easier when you know about them early.',
      },
      {
        position: 2,
        label: 'Buy a second-hand copy',
        effects: [money('needs', -2000, 'Bought a second-hand course book from Needs')],
        resultText: 'Same book, a third of the price.',
        lesson: 'Comparing options can save a lot.',
      },
      {
        position: 3,
        label: 'Borrow it from the library',
        effects: [stat('happiness', -5, 'Waited for the library copy')],
        resultText: 'Free, but you had to wait for it.',
        lesson: 'Free resources are there for everyone, so use them!',
      },
    ],
  },
  {
    title: 'A friend asks to borrow money',
    description: 'A friend is short this month and asks to borrow RM50.',
    category: 'player_expense',
    choices: [
      {
        position: 1,
        label: 'Lend RM50 from savings',
        effects: [money('savings', -5000, 'Lent RM50 to a friend from savings'), stat('happiness', 5, 'Helping a friend felt good')],
        resultText: 'Your friend is grateful.',
        lesson: "Only lend what you could manage without if it isn't paid back.",
      },
      {
        position: 2,
        label: 'Lend RM20 from your fun money',
        effects: [money('wants', -2000, 'Lent RM20 to a friend from Wants'), stat('happiness', 5, 'Helping a friend felt good')],
        resultText: 'You helped in a way that fits your budget.',
        lesson: 'You can help without risking your own needs.',
      },
      {
        position: 3,
        label: 'Kindly say no',
        effects: [],
        resultText: 'Your friend understands.',
        lesson: 'Saying no to protect your budget is okay.',
      },
    ],
  },

  // ---------- Temptations ----------
  {
    title: 'Flash sale on sneakers',
    description: 'Your favourite sneakers are on sale for RM120, today only!',
    category: 'temptation',
    choices: [
      {
        position: 1,
        label: 'Buy with fun money',
        effects: [money('wants', -12000, 'Bought sneakers from Wants'), stat('happiness', 10, 'New sneakers!')],
        resultText: 'New sneakers!',
        lesson: "Spending your Wants money on something you love is what it's for.",
      },
      {
        position: 2,
        label: 'Buy with savings',
        effects: [money('savings', -12000, 'Bought sneakers from savings'), stat('happiness', 10, 'New sneakers!')],
        resultText: 'New sneakers, but your emergency fund is smaller.',
        lesson: '"Today only" is a trick to rush you, so check your plan first.',
      },
      {
        position: 3,
        label: 'Skip it',
        effects: [],
        resultText: 'Your money stays where you planned it.',
        lesson: 'There will always be another sale.',
      },
    ],
  },
  {
    title: 'Buy now, pay later phone',
    description: 'A new phone costs RM600. The shop offers "buy now, pay later".',
    category: 'temptation',
    choices: [
      {
        position: 1,
        label: 'Buy now, pay later',
        effects: [
          loan(60000, 'Bought a phone with buy now, pay later'),
          money('needs', -60000, 'Paid for the phone with the loan'),
          stat('happiness', 15, 'A shiny new phone'),
        ],
        resultText: 'You have the new phone, and repayments for the next 3 months.',
        lesson: '"Pay later" is still a loan, with fees on top.',
      },
      {
        position: 2,
        label: 'Pay in full from savings',
        effects: [money('savings', -60000, 'Bought a phone from savings'), stat('happiness', 15, 'A shiny new phone')],
        resultText: 'New phone, no debt, but much smaller savings.',
        lesson: 'Big buys are best planned for with a savings goal.',
      },
      {
        position: 3,
        label: 'Keep your current phone',
        effects: [],
        resultText: 'It still works fine.',
        lesson: 'Wanting something new is normal; waiting is a choice too.',
      },
    ],
  },
  {
    title: 'Concert night',
    description: 'Friends invite you to a concert. Tickets are RM150.',
    category: 'temptation',
    choices: [
      {
        position: 1,
        label: 'Go to the concert',
        effects: [money('wants', -15000, 'Bought a concert ticket from Wants'), stat('happiness', 15, 'An amazing night out')],
        resultText: 'An amazing night!',
        lesson: 'Fun is part of a healthy budget when it fits your plan.',
      },
      {
        position: 2,
        label: 'Suggest a picnic instead',
        effects: [money('wants', -2000, 'Paid for a picnic from Wants'), stat('happiness', 10, 'A fun picnic with friends')],
        resultText: 'Everyone had fun for much less.',
        lesson: 'Cheaper plans can be just as fun.',
      },
      {
        position: 3,
        label: 'Stay home',
        effects: [stat('happiness', -5, 'Missed the night out')],
        resultText: 'A quiet night in.',
        lesson: "Missing out sometimes is okay; there will be other nights.",
      },
    ],
  },
  {
    title: 'Limited-edition tiger toy',
    description: 'An advert shows a "limited edition" tiger toy for RM80.',
    category: 'temptation',
    choices: [
      {
        position: 1,
        label: 'Buy the limited edition',
        effects: [money('wants', -8000, 'Bought the limited-edition toy from Wants'), stat('happiness', 10, 'Your tiger loves the new toy')],
        resultText: 'Your tiger loves it!',
        lesson: '"Limited edition" makes things feel urgent; check whether it\'s worth it to you.',
      },
      {
        position: 2,
        label: 'Buy a normal toy',
        effects: [money('wants', -2000, 'Bought a normal toy from Wants'), stat('happiness', 8, 'Your tiger loves the new toy')],
        resultText: 'Almost as much fun for a quarter of the price.',
        lesson: 'The cheaper option is often nearly as good.',
      },
      {
        position: 3,
        label: 'Make a toy from a cardboard box',
        effects: [stat('happiness', 5, 'Your tiger is thrilled with the box')],
        resultText: 'Your tiger is thrilled with the box.',
        lesson: "Fun doesn't always need money.",
      },
    ],
  },
  {
    title: 'Free trial ending',
    description: "Your streaming free trial ends tomorrow. After that it's RM30 a month.",
    category: 'temptation',
    choices: [
      {
        position: 1,
        label: 'Keep the subscription',
        effects: [money('wants', -3000, 'Paid for streaming from Wants'), stat('happiness', 5, 'More shows to watch')],
        resultText: 'More shows to watch.',
        lesson: 'Small monthly costs add up, so review them often.',
      },
      {
        position: 2,
        label: 'Share a family plan',
        effects: [money('wants', -1000, 'Paid your share of a family plan from Wants'), stat('happiness', 5, 'More shows to watch')],
        resultText: 'Same shows, lower cost.',
        lesson: 'Sharing can cut costs a lot.',
      },
      {
        position: 3,
        label: 'Cancel before it renews',
        effects: [],
        resultText: 'No charge.',
        lesson: 'Set a reminder when a free trial starts.',
      },
    ],
  },

  // ---------- Bonuses ----------
  {
    title: 'Birthday money',
    description: 'Your family sends RM100 for your birthday!',
    category: 'bonus',
    choices: [
      {
        position: 1,
        label: "Add it all to next month's budget",
        effects: [money('unallocated', 10000, 'Birthday money from your family')],
        resultText: 'Extra money to plan with.',
        lesson: 'Planning surprise money helps it go further.',
      },
      {
        position: 2,
        label: 'Treat yourself now (RM30)',
        effects: [
          money('unallocated', 7000, 'Birthday money, after a RM30 treat'),
          stat('happiness', 10, 'A birthday treat'),
        ],
        resultText: 'A little treat, and the rest to plan with.',
        lesson: 'Enjoying part of a gift and saving the rest is a good balance.',
      },
      {
        position: 3,
        label: 'Buy your tiger extra food (RM30)',
        effects: [
          money('unallocated', 7000, 'Birthday money, after RM30 of extra food'),
          stat('hunger', 15, 'Extra food from your birthday money'),
        ],
        resultText: 'A happy, full tiger.',
        lesson: 'Using extra money on needs gives your budget breathing room.',
      },
    ],
  },
  {
    title: 'Weekend job offer',
    description: 'A shop offers you weekend shifts this month.',
    category: 'bonus',
    choices: [
      {
        position: 1,
        label: 'Work every weekend',
        effects: [
          money('unallocated', 15000, 'Pay from weekend shifts'),
          stat('happiness', -10, 'Your tiger missed you at weekends'),
          stat('cleanliness', -10, 'Less time for baths'),
        ],
        resultText: "Good pay, but you're tired and your tiger misses you.",
        lesson: 'Extra income costs time; balance both.',
      },
      {
        position: 2,
        label: 'Work one weekend',
        effects: [money('unallocated', 7000, 'Pay from one weekend shift'), stat('happiness', -5, 'Your tiger missed you for a weekend')],
        resultText: 'A bit of extra money and still time to play.',
        lesson: 'A little extra income can make a real difference.',
      },
      {
        position: 3,
        label: 'Say no and rest',
        effects: [stat('happiness', 5, 'A relaxing month together')],
        resultText: 'A relaxing month with your tiger.',
        lesson: 'Rest matters too.',
      },
    ],
  },
  {
    title: 'You won a prize!',
    description: 'Your drawing won a contest. Choose RM200 cash or a pet supplies hamper.',
    category: 'bonus',
    choices: [
      {
        position: 1,
        label: 'Take the cash',
        effects: [money('unallocated', 20000, 'Prize money')],
        resultText: 'RM200 to plan with next month.',
        lesson: 'Cash gives you the most choice.',
      },
      {
        position: 2,
        label: 'Take the hamper',
        effects: [
          stat('hunger', 20, 'Food from the prize hamper'),
          stat('cleanliness', 20, 'Soap from the prize hamper'),
          stat('happiness', 10, 'Toys from the prize hamper'),
        ],
        resultText: 'Food, soap and toys for your tiger!',
        lesson: "Supplies you'd buy anyway are as good as money saved.",
      },
      {
        position: 3,
        label: 'Half cash, half supplies',
        effects: [
          money('unallocated', 10000, 'Half of the prize in cash'),
          stat('hunger', 10, 'Food from the prize'),
          stat('cleanliness', 10, 'Soap from the prize'),
        ],
        resultText: 'A bit of both.',
        lesson: 'Splitting is a smart way to cover today and tomorrow.',
      },
    ],
  },
  {
    title: 'Clear out old things',
    description: 'You find clothes and games you no longer use. They could sell for RM80.',
    category: 'bonus',
    choices: [
      {
        position: 1,
        label: 'Sell everything',
        effects: [money('unallocated', 8000, 'Sold old things online'), stat('happiness', -5, 'A whole weekend packing parcels')],
        resultText: 'RM80 earned, but packing parcels took the whole weekend.',
        lesson: 'Unused things can turn into money.',
      },
      {
        position: 2,
        label: 'Sell a few things',
        effects: [money('unallocated', 4000, 'Sold a few old things online')],
        resultText: 'A quick RM40.',
        lesson: 'Even a small clear-out helps.',
      },
      {
        position: 3,
        label: 'Keep everything',
        effects: [],
        resultText: 'Nothing changes.',
        lesson: "That's fine; just ask yourself if you'll use them.",
      },
    ],
  },
  {
    title: 'Your tiger in an advert',
    description: 'A pet food brand wants your tiger in an advert and offers RM120.',
    category: 'bonus',
    choices: [
      {
        position: 1,
        label: 'Accept the job',
        effects: [
          money('unallocated', 12000, 'Paid for the advert'),
          stat('happiness', -10, 'A long photo shoot'),
          stat('cleanliness', -10, 'A muddy outdoor shoot'),
        ],
        resultText: 'RM120 earned after a long, muddy outdoor shoot.',
        lesson: "Earning money takes effort, so it's worth spending wisely.",
      },
      {
        position: 2,
        label: 'Accept and give RM20 to an animal shelter',
        effects: [
          money('unallocated', 10000, 'Paid for the advert, after giving RM20 to a shelter'),
          stat('happiness', -5, 'A long photo shoot, but giving felt good'),
        ],
        resultText: 'You earned money and helped other animals.',
        lesson: 'Giving a little feels good and can fit any budget.',
      },
      {
        position: 3,
        label: 'Say no thanks',
        effects: [],
        resultText: 'Your tiger stays a regular tiger.',
        lesson: 'Not every offer is worth your time.',
      },
    ],
  },
];
