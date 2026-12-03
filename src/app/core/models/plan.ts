/** A subscription plan as the plan cards show it (onboarding and billing). `null` limit = unlimited. */
export interface Plan {
  id: string;
  name: string;
  description: string;
  /** Monthly price in EGP. */
  price: number;
  limits: {
    branches: number | null;
    products: number | null;
    cashiers: number | null;
    variants: boolean;
  };
}
