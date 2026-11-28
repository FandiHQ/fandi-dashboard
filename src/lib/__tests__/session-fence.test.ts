import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionFence, responseBelongsToSession } from '../session-fence.ts';

const a = { user: { id: 'A' }, access_token: 'synthetic-A' };
const b = { user: { id: 'B' }, access_token: 'synthetic-B' };
function start() { const fence = new SessionFence(); fence.activate(); fence.observe(a); return fence; }

test('current session and provider identity accept a legitimate response', () => {
    const fence = start();
    assert.equal(fence.isCurrent(fence.ticket()!, a), true);
});
test('A response cannot be accepted after A -> logout -> B', () => {
    const fence = start(), old = fence.ticket()!;
    fence.observe(null); fence.observe(b);
    assert.equal(fence.isCurrent(old), false);
    assert.equal(fence.isCurrent(fence.ticket()!, b), true);
});
test('old A response cannot be accepted after logout and new login of same A', () => {
    const fence = start(), old = fence.ticket()!;
    fence.observe(null); fence.observe(a);
    assert.equal(fence.isCurrent(old, a), false);
});
test('same identity event on focus does not invalidate pending current work', () => {
    const fence = start(), old = fence.ticket()!;
    assert.equal(fence.observe({ ...a }), false);
    assert.equal(fence.isCurrent(old, a), true);
});
test('provider state changed before its broadcast cannot commit old response', () => {
    const fence = start();
    assert.equal(fence.isCurrent(fence.ticket()!, b), false);
    assert.equal(fence.isCurrent(fence.ticket()!, null), false);
});
test('token refresh invalidates old work; accepts new token for same subject', () => {
    const fence = start(), old = fence.ticket()!;
    const refreshed = { ...a, access_token: 'synthetic-A-refreshed' };
    fence.observe(refreshed);
    assert.equal(fence.isCurrent(old, refreshed), false);
    assert.equal(fence.isCurrent(fence.ticket()!, refreshed), true);
});
test('StrictMode disposal and remount invalidate first mount continuations', () => {
    const fence = start(), old = fence.ticket()!;
    fence.dispose(); fence.activate(); fence.observe(a);
    assert.equal(fence.isCurrent(old, a), false);
});
test('disposed listener cannot restore a user, even with matching session', () => {
    const fence = start(), old = fence.ticket()!;
    fence.dispose();
    assert.equal(fence.observe(a), false);
    assert.equal(fence.ticket(), null);
    assert.equal(fence.isCurrent(old, a), false);
});

const bearer = (sub: string) => `Bearer synthetic.${Buffer.from(JSON.stringify({sub})).toString('base64url')}.signature`;
test('late private mutation response from A cannot reach B callbacks', () => {
    assert.equal(responseBelongsToSession(bearer('A'), b), false);
});
test('successful mutation remains usable after token refresh of same account', () => {
    assert.equal(responseBelongsToSession(bearer('A'), a), true);
});
test('logout rejects private response even without a replacement account', () => {
    assert.equal(responseBelongsToSession(bearer('A'), null), false);
});
test('public response remains usable; malformed bearer is not a matching identity', () => {
    assert.equal(responseBelongsToSession(undefined, null), true);
    assert.equal(responseBelongsToSession('Bearer malformed', b), false);
});
