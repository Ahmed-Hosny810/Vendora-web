import { ToastService } from './toast.service';
/**
 * Shows the toasts from ToastService. Placed ONCE, in app.ts.
 * Screen readers are informed by ToastService (LiveAnnouncer), not by this markup.
 */
export declare class VdToaster {
    protected readonly toast: ToastService;
}
