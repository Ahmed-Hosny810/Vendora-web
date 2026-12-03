import { OnDestroy } from '@angular/core';
/**
 * Marks the heading of a dialog or drawer, so screen readers announce it
 * when the dialog opens ("Add category, dialog").
 * CDK has no title directive of its own (Angular Material adds one the same way).
 *
 * @example
 * <h2 vdDialogTitle>Add category</h2>
 */
export declare class VdDialogTitle implements OnDestroy {
    protected readonly id: string;
    private readonly container;
    constructor();
    ngOnDestroy(): void;
}
