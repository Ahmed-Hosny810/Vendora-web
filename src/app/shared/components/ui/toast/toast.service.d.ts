export type ToastType = 'success' | 'info' | 'warning' | 'error';
export interface ToastOptions {
    /** Second, smaller line. */
    body?: string;
    /** Label of one button inside the toast, e.g. "Undo". */
    action?: string;
    /** Runs when the action button is pressed (the toast then closes). */
    onAction?: () => void;
    /** Milliseconds before it hides. 0 = stays until closed. Default 5000; errors stay. */
    duration?: number;
}
export interface Toast extends ToastOptions {
    readonly id: number;
    readonly type: ToastType;
    readonly title: string;
    /** True for a moment before removal, so it can fade out. */
    readonly leaving: boolean;
}
/**
 * Short messages in the corner: "Product saved".
 * Pass text that is already translated. <vd-toaster /> (in app.ts) shows them.
 *
 * @example
 * private readonly toast = inject(ToastService);
 * this.toast.success(t('product.saved'));
 * this.toast.error(t('payment.failed'), { action: t('common.retry'), onAction: () => this.pay() });
 */
export declare class ToastService {
    private readonly announcer;
    private readonly timers;
    private nextId;
    private readonly _toasts;
    readonly toasts: import("@angular/core").Signal<readonly Toast[]>;
    success(title: string, options?: ToastOptions): number;
    info(title: string, options?: ToastOptions): number;
    warning(title: string, options?: ToastOptions): number;
    error(title: string, options?: ToastOptions): number;
    show(type: ToastType, title: string, options?: ToastOptions): number;
    dismiss(id: number): void;
    /** Runs the toast's action, then closes it. */
    runAction(toast: Toast): void;
    private clearTimer;
}
