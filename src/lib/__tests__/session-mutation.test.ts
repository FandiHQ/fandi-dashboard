import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSessionMutation, sameAuthSession } from '../session-mutation.ts';

const jwt = (sub: string, session_id: string, generation = 1) =>
    `header.${Buffer.from(JSON.stringify({ sub, session_id, generation })).toString('base64url')}.signature`;

test('refresh of the same SDK session remains eligible for explicit logout', () => {
    assert.equal(sameAuthSession(jwt('A', 'one'), jwt('A', 'one', 2)), true);
});
test('new login of same account is not the old session', () => {
    assert.equal(sameAuthSession(jwt('A', 'one'), jwt('A', 'two')), false);
});
test('different account cannot be logged out by stale action', () => {
    assert.equal(sameAuthSession(jwt('A', 'one'), jwt('B', 'one')), false);
});
test('unparseable different tokens cannot authorize stale logout', () => {
    assert.equal(sameAuthSession('badA', 'badB'), false);
});
test('unchanged token is accepted without decoding', () => {
    assert.equal(sameAuthSession('same', 'same'), true);
});
test('missing cross-tab lock fails closed without running operation', async () => {
    let called = false;
    await assert.rejects(runSessionMutation(async () => { called = true; }, undefined, 'qa'), /SESSION_COORDINATION_UNAVAILABLE/);
    assert.equal(called, false);
});
test('uses exclusive lock and preserves legitimate result', async () => {
    const locks = { request: async (name: string, options: LockOptions, work: () => Promise<number>) => {
        assert.equal(name, 'qa'); assert.equal(options.mode, 'exclusive'); assert(options.signal);
        return work();
    } } as unknown as Pick<LockManager, 'request'>;
    assert.equal(await runSessionMutation(async () => 42, locks, 'qa'), 42);
});
test('operation failure propagates instead of claiming logout success', async () => {
    const locks = { request: async (_name: string, _options: LockOptions, work: () => Promise<unknown>) => work() } as unknown as Pick<LockManager, 'request'>;
    await assert.rejects(runSessionMutation(async () => { throw Error('offline'); }, locks, 'qa'), /offline/);
});
