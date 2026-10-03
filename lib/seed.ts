import type { Config, MenuItem, ModifierGroup } from './types';

const opts = (...names: string[]) =>
  names.map((name) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name }));

const groups: ModifierGroup[] = [
  { id: 'milk', name: 'Milk', multi: false, required: true, options: opts('Whole Milk', 'Oat Milk') },
  { id: 'hotness', name: 'Hotness', multi: false, required: true, options: opts('Hot', 'Iced') },
  {
    id: 'sweet',
    name: 'Sweet or unsweet?',
    multi: false,
    required: true,
    options: opts('Unsweetened (default)', 'Less sweet', 'More sweet'),
  },
  {
    id: 'flight',
    name: 'Flight items',
    multi: true,
    required: true,
    options: opts(
      'Iced vine garden matcha latte',
      'Iced black sesame latte',
      'Iced cardamom latte',
      'Iced bonfire tea latte',
      'Iced jasmine milk tea',
      'Iced osmanthus oolong milk tea',
    ),
  },
];

const item = (name: string, category: string, groupIds: string[]): MenuItem => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  category,
  available: true,
  groupIds,
});

const items: MenuItem[] = [
  item('Americano', 'Espresso', ['hotness']),
  item('Latte', 'Espresso', ['milk', 'hotness']),
  item('Cortado', 'Espresso', ['milk']),
  item('Matcha Latte', 'Chas', ['milk', 'hotness', 'sweet']),
  item('Hojicha Latte', 'Chas', ['milk', 'hotness', 'sweet']),
  item('Usucha', 'Chas', ['hotness']),
  item('Yuzu Matcha Soda', 'Seasonal', []),
  item('Flight', 'Seasonal', ['flight']),
  item('Vine Garden Matcha Latte', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
  item('Black Sesame Latte', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
  item('Cardamom Latte', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
  item('Jasmine Milk Tea', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
  item('Bonfire Tea Latte', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
  item('Osmanthus Oolong Milk Tea', 'The Greatest Hits', ['milk', 'hotness', 'sweet']),
];

export const seedConfig = (): Config => ({ open: true, items, groups });
