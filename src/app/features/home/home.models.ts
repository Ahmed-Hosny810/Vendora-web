import { LucideIcon } from '@lucide/angular';

/** A Lucide icon class, e.g. LucidePackage. Shown with <svg [lucideIcon]="icon">. */
export type IconType = LucideIcon;

/** Background colour of a product picture in the demo screens. */
export type ProductTone = 'butter' | 'mint' | 'pine';

/** A product in the demo screens. Names come from home.products.<key>. */
export interface DemoProduct {
  key: 'coffee' | 'mug' | 'dates' | 'oil' | 'towel' | 'wrap';
  price: string;
  tone: ProductTone;
  icon: IconType;
  /** Units in stock; null = stock isn't tracked (a service). */
  stock: number | null;
}

/** One bar in the hero's "Today · 3 branches" card. */
export interface BranchBar {
  key: 'zamalek' | 'heliopolis' | 'newCairo';
  amount: string;
  /** Bar length, 0–100. */
  share: number;
}
