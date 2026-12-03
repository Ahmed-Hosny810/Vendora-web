export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
export type ButtonSize = 'sm' | 'md' | 'lg';
/**
 * Vendora button. Applied to a real <button> or <a>, so keyboard, forms,
 * `disabled` and `routerLink` keep working as normal.
 *
 * @example
 * <button vdButton="primary" type="submit">Save</button>
 * <button vdButton type="button">Cancel</button>            ← secondary is the default
 * <a vdButton="ghost" routerLink="/products">All products</a>
 * <button vdButton="primary" [loading]="saving()">Save</button>
 * <button vdButton="primary"><svg lucidePlus></svg> Add product</button>
 */
export declare class VdButton {
    /** `vdButton="primary"`. An empty `vdButton` means secondary. */
    readonly variant: import("@angular/core").InputSignalWithTransform<ButtonVariant, "" | ButtonVariant>;
    readonly size: import("@angular/core").InputSignal<ButtonSize>;
    /** Full width. */
    readonly block: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
    /** Marketing style: ink edge that lifts into an offset shadow on hover. */
    readonly stamp: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
    /** Shows a spinner and ignores clicks, but keeps focus (unlike `disabled`). */
    readonly loading: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
    protected readonly hostClass: import("@angular/core").Signal<string>;
    constructor();
}
