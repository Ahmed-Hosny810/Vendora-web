import { DialogRef } from '@angular/cdk/dialog';
export interface ConfirmDialogData {
    title: string;
    message?: string;
    /** Default: "Confirm" (translated). */
    confirmText?: string;
    /** Default: "Cancel" (translated). */
    cancelText?: string;
    /** Red confirm button, for actions that delete or can't be undone. */
    danger?: boolean;
}
/**
 * A ready-made yes/no dialog. Closes with `true` (confirmed);
 * Cancel, Esc and clicking outside all give a falsy result.
 * Focus starts on the title, so pressing Enter by accident does nothing.
 *
 * @example
 * const ref = this.dialog.open<boolean, ConfirmDialogData>(VdConfirmDialog, {
 *   data: { title: t('product.deleteTitle'), message: t('product.deleteText'), confirmText: t('common.delete'), danger: true },
 * });
 * ref.closed.subscribe((confirmed) => { if (confirmed) this.delete(); });
 */
export declare class VdConfirmDialog {
    protected readonly data: ConfirmDialogData;
    protected readonly ref: DialogRef<boolean, unknown>;
}
