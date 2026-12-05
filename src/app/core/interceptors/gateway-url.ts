import { environment } from '../../../envs/environment';

/** The gateway address without a trailing slash, e.g. https://localhost:7000 */
export const apiBaseUrl = environment.apiUrl.replace(/\/+$/, '');

/** A call to the gateway's API (not the token endpoint, assets or translation files). */
export function isGatewayApiUrl(url: string): boolean {
  return url.startsWith(`${apiBaseUrl}/api/`);
}

/** A call to the gateway's API or to the token endpoint. */
export function isGatewayUrl(url: string): boolean {
  return isGatewayApiUrl(url) || url.startsWith(`${apiBaseUrl}/connect/`);
}
