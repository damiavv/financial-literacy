// Salary, shop prices and item effects. Money is whole sen (RM80 = 8000).
// TODO: placeholder. Prices are Member 1's and effects are Member 3's, both to test in play.
export const MONTHLY_SALARY_SEN = 100_000;

// A month of basic needs may cost at most this share of the salary, because loans may take the rest.
export const MAX_NEEDS_PERCENT = 70;

// A better item must cost more in proportion, or players could skip weeks for free.
export const SHOP_ITEMS = [
  { key: 'food', name: 'Food', description: 'A filling meal for your tiger.', priceSen: 7_000, paidFrom: 'needs', stat: 'hunger', change: 10, reason: 'Your tiger enjoyed a good meal' },
  { key: 'soap', name: 'Soap', description: 'A warm, bubbly bath.', priceSen: 3_500, paidFrom: 'needs', stat: 'cleanliness', change: 8, reason: 'Your tiger had a bubbly bath' },
  { key: 'toy', name: 'Toy', description: 'Something fun to chase.', priceSen: 3_000, paidFrom: 'wants', stat: 'happiness', change: 7, reason: 'Your tiger loved the new toy' },
  { key: 'accessory', name: 'Accessory', description: 'A dress-up treat for the day.', priceSen: 3_000, paidFrom: 'wants', stat: 'happiness', change: 7, reason: 'Your tiger felt very stylish' },
];
