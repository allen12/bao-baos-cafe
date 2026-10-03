export type ModifierOption = { id: string; name: string };

export type ModifierGroup = {
  id: string;
  name: string;
  /** Customer may pick more than one option. */
  multi: boolean;
  /** Customer must pick at least one option. */
  required: boolean;
  options: ModifierOption[];
};

export type MenuItem = {
  id: string;
  name: string;
  category: string;
  available: boolean;
  groupIds: string[];
  /** Set when an image has been uploaded; used to bust the cache. */
  imageVersion?: number;
};

export type Config = {
  open: boolean;
  items: MenuItem[];
  groups: ModifierGroup[];
};

export type Dine = 'here' | 'togo';

export type OrderMod = { group: string; options: string[] };

export type Order = {
  id: string;
  name: string;
  itemName: string;
  mods: OrderMod[];
  dine: Dine;
  status: 'pending' | 'fulfilled';
  createdAt: number;
  fulfilledAt?: number;
};
