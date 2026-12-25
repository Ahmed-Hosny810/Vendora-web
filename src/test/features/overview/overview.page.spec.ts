import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { describe, expect, it } from 'vitest';
import { AppSession, SetupTask } from '../../../app/core/session';
import { OverviewPage } from '../../../app/features/overview/overview.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

function open(checked: boolean, tasks: SetupTask[]) {
  const setupChecked = signal(checked);
  const session = {
    isManager: () => true,
    user: () => ({ name: 'Ahmed Ali' }),
    branch: () => null,
    setupTotal: 8,
    setupDone: signal(new Set(tasks)),
    setupChecked,
  };
  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
    providers: [provideRouter([]), AppShell, { provide: AppSession, useValue: session }],
  });
  const fixture = TestBed.createComponent(OverviewPage);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  return { fixture, el, setupChecked };
}

const checklist = (el: HTMLElement) => el.querySelector('app-setup-checklist');

describe('OverviewPage setup', () => {
  it('shows a placeholder, never "nothing done", until the check is back', () => {
    const { fixture, el, setupChecked } = open(false, []);
    expect(checklist(el)).toBeNull();
    expect(el.querySelector('h1')).toBeNull();
    expect(el.querySelector('.tape-sk')).not.toBeNull();

    setupChecked.set(true); // a new business: really nothing done
    fixture.detectChanges();
    expect(checklist(el)).not.toBeNull();
    expect(el.querySelector('h1')!.textContent).toContain('welcome');
    expect(el.querySelector('.tape-sk')).toBeNull();
  });

  it('shows saved tasks without waiting', () => {
    const { el } = open(false, ['branch']);
    expect(checklist(el)).not.toBeNull();
    expect(el.querySelector('h1')!.textContent).toContain('progress');
  });
});
