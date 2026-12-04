import { DialogConfig, DialogRef } from '@angular/cdk/dialog';
import { ComponentType } from '@angular/cdk/portal';
import { Provider } from '@angular/core';
/**
 * Default options for every `Dialog.open()` in the app: our backdrop and panel
 * classes (styled in styles/components/_overlays.scss). Add once in app.config.ts.
 */
export declare function provideDialogDefaults(): Provider;
/**
 * Opens a CDK dialog as a side drawer: full height, at the end side of the
 * screen (right in English, left in Arabic). Call it in a field, like inject().
 * The drawer content is a normal component using the .vd-drawer classes.
 *
 * @example
 * private readonly openDrawer = injectDrawer();
 *
 * edit(product: Product) {
 *   const ref = this.openDrawer(EditProductDrawer, { data: product });
 *   ref.closed.subscribe((saved) => …);
 * }
 */
export declare function injectDrawer(): <R = unknown, D = unknown, C = unknown>(component: ComponentType<C>, config?: DialogConfig<D, DialogRef<R, C>>) => DialogRef<R, C>;
