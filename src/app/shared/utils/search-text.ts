import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, map } from 'rxjs';

/**
 * The text of a search box once typing pauses (300 ms), trimmed: one request per word,
 * not per letter. Call it where a page's fields are set up.
 */
export function searchText(query: Signal<string>): Signal<string> {
  return toSignal(
    toObservable(query).pipe(
      debounceTime(300),
      map((text) => text.trim()),
    ),
    { initialValue: '' },
  );
}
