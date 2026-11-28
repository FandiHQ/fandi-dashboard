/** Client race guard only. Authentication/authorization still belongs to the API. */
export interface SessionIdentity {
    access_token: string;
    user: { id: string };
}

export interface SessionTicket {
    revision: number;
    subject: string;
    token: string;
}

// Compare identity for delivery of a response, not for authorization. The API
// still verifies JWTs. Token refresh for the SAME user must not turn a successful
// mutation into an apparent failure (and invite a duplicate retry).
export function responseBelongsToSession(authorization: unknown, session: SessionIdentity | null): boolean {
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return true;
    if (!session) return false;
    const token = authorization.slice(7);
    if (token === session.access_token) return true;
    try {
        const payload = token.split('.')[1];
        const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
        return typeof claims.sub === 'string' && claims.sub === session.user.id;
    } catch { return false; }
}

export class SessionChangedError extends Error {
    constructor() {
        super('SESSION_CHANGED');
        this.name = 'SessionChangedError';
    }
}

export class SessionFence {
    private revision = 0;
    private active = false;
    private session: SessionIdentity | null = null;

    activate(): void { this.active = true; this.revision++; }
    dispose(): void { this.active = false; this.session = null; this.revision++; }

    observe(session: SessionIdentity | null): boolean {
        if (!this.active) return false;
        if (this.session?.user.id === session?.user.id &&
            this.session?.access_token === session?.access_token) return false;
        this.session = session;
        this.revision++;
        return true;
    }

    ticket(): SessionTicket | null {
        return this.active && this.session ? {
            revision: this.revision, subject: this.session.user.id,
            token: this.session.access_token,
        } : null;
    }

    isCurrent(ticket: SessionTicket, session?: SessionIdentity | null): boolean {
        return this.active && ticket.revision === this.revision &&
            ticket.subject === this.session?.user.id && ticket.token === this.session?.access_token &&
            (session === undefined || (session?.user.id === ticket.subject && session.access_token === ticket.token));
    }
}
