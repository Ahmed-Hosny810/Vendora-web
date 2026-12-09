import { inject, Injectable } from '@angular/core';
import { HttpTransportType, HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { firstValueFrom, Observable } from 'rxjs';

import { apiBaseUrl } from '../../../interceptors/gateway-url';
import { AuthService } from '../../identity/auth/auth.service';
import { TokenStoreService } from '../../identity/token-store/token-store.service';

/** The message the Tenant service sends (BillingHub.PaymentChangedEvent). */
const PAYMENT_CHANGED = 'paymentChanged';
/** How long to wait before trying the first connection again when it fails. */
const RETRY_FIRST_CONNECT_MS = 5000;

/**
 * The live channel to the Tenant service (/hubs/billing, through the gateway). The server only
 * pushes a hint that a payment changed; the facts always come from the REST API.
 */
@Injectable({ providedIn: 'root' })
export class BillingHubService {
  private readonly tokens = inject(TokenStoreService);
  private readonly auth = inject(AuthService);

  /**
   * Opens the connection when subscribed and closes it when unsubscribed. Emits whenever the
   * page should read the payment state again:
   *  - once the connection is open (a result may have arrived before it was),
   *  - when the server says a payment changed,
   *  - after SignalR reconnects (messages sent while it was down are lost).
   * Never errors: if the first connection fails it is tried again every few seconds.
   */
  watchPayments(): Observable<void> {
    return new Observable<void>((subscriber) => {
      const connection = new HubConnectionBuilder()
        .withUrl(`${apiBaseUrl}/hubs/billing`, {
          // Browsers cannot set headers on a WebSocket, so the token travels in the URL
          // (?access_token=) and the Tenant service moves it into the header.
          accessTokenFactory: () => this.accessToken(),
          transport: HttpTransportType.WebSockets,
          skipNegotiation: true,
        })
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Warning)
        .build();

      let closed = false;
      let retryTimer: ReturnType<typeof setTimeout> | undefined;

      connection.on(PAYMENT_CHANGED, () => subscriber.next());
      connection.onreconnected(() => subscriber.next());

      const start = (): void => {
        connection
          .start()
          .then(() => subscriber.next())
          .catch(() => {
            if (!closed) retryTimer = setTimeout(start, RETRY_FIRST_CONNECT_MS);
          });
      };
      start();

      return () => {
        closed = true;
        clearTimeout(retryTimer);
        void stop(connection);
      };
    });
  }

  /** Called by SignalR on every (re)connect: a token that is still good, refreshed if it is not. */
  private async accessToken(): Promise<string> {
    if (!this.tokens.hasFreshAccessToken()) {
      await firstValueFrom(this.auth.refresh());
    }
    return this.tokens.getAccessToken() ?? '';
  }
}

async function stop(connection: HubConnection): Promise<void> {
  try {
    await connection.stop();
  } catch {
    /* already closed */
  }
}
