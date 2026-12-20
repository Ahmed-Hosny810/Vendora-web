import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideCircleExclamationPoint,
  LucideMonitor,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
} from '@lucide/angular';
import { firstValueFrom, forkJoin, Observable } from 'rxjs';

import { BranchesService } from '../../../core/services/branch/branches/branches.service';
import { PosTerminalsService } from '../../../core/services/branch/pos-terminals/pos-terminals.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { PageHead } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toBranch, toTerminal, toTerminalRequest } from '../../../shared/mappers/branch';
import { isCodeTaken } from '../branch-errors';
import { SaveResult, Terminal, TerminalForm } from '../branches.models';
import { BranchShop } from '../components/branch-shop/branch-shop';
import { TerminalDrawer, TerminalDrawerData } from '../components/terminal-drawer/terminal-drawer';

type Tab = 'details' | 'terminals';

/**
 * One branch (/branches/:id): Details and Terminals tabs.
 * Details shows its fields and the storefront; with no terminals yet,
 * a "Next: add a terminal" card. Terminals lists its counters.
 * Add/Edit terminal opens a side drawer.
 */
@Component({
  selector: 'app-branch-details-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    BranchShop,
    LucideCircleExclamationPoint,
    LucideMonitor,
    LucidePencil,
    LucidePlus,
    LucideRefreshCw,
  ],
  templateUrl: './branch-details.page.html',
  styleUrl: './branch-details.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/branches/<lang>.json (keys start with "branches.").
  providers: [provideTranslocoScope('branches')],
})
export class BranchDetailsPage {
  private readonly shell = inject(AppShell);
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly branchesApi = inject(BranchesService);
  private readonly terminalsApi = inject(PosTerminalsService);
  private readonly session = inject(AppSession);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly branchId = this.route.snapshot.paramMap.get('id') ?? '';

  /** The branch, its terminals, and all branches (for the drawer's Branch select), loaded together. */
  private readonly data = rxResource({
    stream: () =>
      forkJoin({
        branch: this.branchesApi.getById(this.branchId),
        terminals: this.terminalsApi.listByBranch(this.branchId),
        all: this.branchesApi.list(),
      }),
  });

  /** A refresh after a change keeps the page on screen: "ready" whenever there is data. */
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly branch = computed(() =>
    this.data.hasValue() ? toBranch(this.data.value().branch) : null,
  );
  protected readonly terminals = computed(() =>
    this.data.hasValue() ? this.data.value().terminals.map(toTerminal) : [],
  );
  protected readonly branches = computed(() =>
    this.data.hasValue() ? this.data.value().all.map(toBranch) : [],
  );

  /** The terminal added last: its row flashes once. */
  protected readonly newTerminalId = signal<string | null>(null);

  /** Opens on Terminals when the link says so (?tab=terminals, from the "Branch saved" toast). */
  protected readonly tab = signal<Tab>(
    this.route.snapshot.queryParamMap.get('tab') === 'terminals' ? 'terminals' : 'details',
  );

  protected readonly branchOptions = computed(() => {
    const list = this.branches();
    const current = this.branch();
    // The current branch is always selectable, even before the list loads.
    return current && !list.some((b) => b.id === current.id)
      ? [{ id: current.id, nameEn: current.nameEn }, ...list]
      : list;
  });

  constructor() {
    // Top bar: "Branches and terminals › Nasr City" once the branch is loaded.
    effect(() => this.setTitle(this.branch()?.nameEn ?? null));
  }

  protected load(): void {
    this.data.reload();
  }

  /** The main branch is changed on its own, not through the edit form. */
  protected makeMain(): void {
    this.change(this.branchesApi.setMain(this.branchId));
  }

  protected toggleActive(): void {
    this.change(
      this.branch()?.active
        ? this.branchesApi.deactivate(this.branchId)
        : this.branchesApi.activate(this.branchId),
    );
  }

  /** Runs a change on this branch, then refreshes the page and the branch switcher. */
  private change(request$: Observable<string>): void {
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.data.reload();
        this.session.reloadWorkspace();
        this.toast.success(this.t('details.changed'));
      },
      error: () => this.toast.error(this.t('details.actionFailed')),
    });
  }

  private setTitle(name: string | null): void {
    this.shell.setPage(name ? { text: name } : { key: 'nav.branches' }, [
      { key: 'nav.branches', link: '/branches' },
      name ? { text: name } : { key: 'nav.branches' },
    ]);
  }

  protected openTerminal(terminal?: Terminal): void {
    const data: TerminalDrawerData = {
      branches: this.branchOptions(),
      branchId: this.branchId,
      terminal,
      save: (value) => this.saveTerminal(value, terminal),
    };
    // The page's injector, so the drawer gets this page's translations.
    const ref = this.openDrawer<TerminalForm, TerminalDrawerData, TerminalDrawer>(TerminalDrawer, {
      data,
      injector: this.injector,
    });
    ref.closed.subscribe((saved) => {
      if (saved) this.tab.set('terminals');
    });
  }

  /** Called by the drawer's Save. Return what happened; the drawer shows it. */
  protected async saveTerminal(value: TerminalForm, existing?: Terminal): Promise<SaveResult> {
    const request = toTerminalRequest(value);
    try {
      const id = existing
        ? await firstValueFrom(this.terminalsApi.update(existing.branchId, existing.id, request))
        : await firstValueFrom(this.terminalsApi.create(value.branchId, request));
      this.newTerminalId.set(id);
      this.data.reload();
      this.session.reloadWorkspace();
      this.toast.success(this.t('details.terminalSaved'));
      return 'saved';
    } catch (error) {
      return isCodeTaken(error) ? 'codeTaken' : 'failed';
    }
  }

  private t(key: string): string {
    return this.transloco.translate('branches.' + key);
  }
}
