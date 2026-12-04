/**
 * A money amount: "1,284.50 EGP" in English, "1,284.50 ج.م" in Arabic.
 * Digits stay Latin in both languages (as in the designs), with equal-width
 * digits so totals line up. Size comes from the parent or a type class.
 *
 * @example
 * <vd-money [amount]="item.price" />
 * <vd-money class="figure-lg" [amount]="total()" />
 */
export declare class VdMoney {
    readonly amount: import("@angular/core").InputSignal<number>;
    /** Key in public/i18n/*.json → currency.<code>. */
    readonly currency: import("@angular/core").InputSignal<string>;
    readonly fractionDigits: import("@angular/core").InputSignal<number>;
    private readonly formatter;
    protected readonly formatted: import("@angular/core").Signal<string>;
}
