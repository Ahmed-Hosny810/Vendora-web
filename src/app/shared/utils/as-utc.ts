/** The backend sends UTC times without a "Z", which the browser would read as local time. */
export function asUtc(time: string): string {
  return /(Z|[+-]\d\d:\d\d)$/.test(time) ? time : time + 'Z';
}
