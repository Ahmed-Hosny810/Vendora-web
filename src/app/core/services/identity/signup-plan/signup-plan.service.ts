import { Injectable } from '@angular/core';

const KEY = 'vendora.signupPlan';

/**
 * Remembers the plan code the visitor picked on the home page (`/sign-up?plan=<code>`)
 * until onboarding can use it. It lives in sessionStorage so it survives the trip to the
 * verification email and back in the same tab. It is a plan code, never a secret.
 */
@Injectable({ providedIn: 'root' })
export class SignupPlanService {
  set(code: string | null): void {
    try {
      if (code) sessionStorage.setItem(KEY, code);
    } catch {
      // storage blocked: the plan step simply starts without a preselected plan
    }
  }

  get(): string | null {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  }

  clear(): void {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // nothing to clear
    }
  }
}
