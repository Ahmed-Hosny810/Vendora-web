/**
 * The Vendora wordmark: a butter price tag + "vendora".
 * It is never translated or mirrored (logos stay the same in Arabic).
 * Wrap it in a link yourself; hovering or focusing that link sways the tag.
 *
 * @example
 * <a routerLink="/" aria-label="Vendora home"><vd-wordmark intro /></a>
 * <vd-wordmark size="sm" />   on dark: put it inside .vd-inverse
 */
export declare class VdWordmark {
    /** Swing the tag in once when it appears (use in the main header only). */
    readonly intro: import("@angular/core").InputSignalWithTransform<boolean, unknown>;
    readonly size: import("@angular/core").InputSignal<"sm" | "md" | "lg">;
}
