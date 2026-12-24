/** What a host may ask this platform to do. */
export type HostOperation = 'assist' | 'evidence' | 'retention' | 'insights';

/** An application that has signed its own people in, e.g. the Tutors reader's server. */
export interface Host {
  readonly id: string;
  readonly operations: readonly HostOperation[];
}

/** Driven port: authentication of the hosts that call the platform (docs/adr/0011). */
export interface Identity {
  /** The host a token belongs to, or null when it is empty, unknown or expired. */
  verify(token: string): Promise<Host | null>;
}
