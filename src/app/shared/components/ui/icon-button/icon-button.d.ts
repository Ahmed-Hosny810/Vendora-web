/**
 * A square button that shows only an icon. `label` is required: it's what
 * screen readers announce, since there's no visible text.
 *
 * @example
 * <button vdIconButton type="button" [label]="t('common.close')" (click)="close()">
 *   <svg lucideX></svg>
 * </button>
 */
export declare class VdIconButton {
    readonly label: import("@angular/core").InputSignal<string>;
    readonly size: import("@angular/core").InputSignal<"sm" | "md">;
    readonly outline: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
}
