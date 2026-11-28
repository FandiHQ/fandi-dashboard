import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordFlow } from '../session-password.ts';

function fixture() {
    let subject = 'A', token = 'session-A', currentLevel = 'aal1', nextLevel = 'aal1';
    let writes = 0, signError: unknown = null, assuranceError: unknown = null;
    const auth = {
        async getSession() { return { data: { session: { access_token: token, user: { id: subject, email: 'synthetic@example.invalid' } } }, error: null }; },
        async signInWithPassword() { return { error: signError }; },
        async updateUser() { writes++; return { error: null }; },
        mfa: { async getAuthenticatorAssuranceLevel() { return { data: { currentLevel, nextLevel }, error: assuranceError }; } },
    };
    return { auth, flow: createPasswordFlow(auth, (a,b) => a === b), writes: () => writes,
        mfa: () => { nextLevel = 'aal2'; }, verified: () => { currentLevel = 'aal2'; },
        switchAccount: () => { subject = 'B'; }, newLogin: () => { token = 'session-B'; },
        wrongPassword: () => { signError = new Error('wrong'); }, brokenAssurance: () => { assuranceError = new Error('unavailable'); } };
}
test('password without MFA is updated exactly once after reauthentication', async () => {
    const f = fixture(); assert.equal((await f.flow.begin('A','old','new')).phase,'update'); assert.equal(f.writes(),1);
});
test('incorrect password never writes', async () => {
    const f = fixture(); f.wrongPassword(); assert.equal((await f.flow.begin('A','old','new')).phase,'verify'); assert.equal(f.writes(),0);
});
test('MFA pauses without writing; aal2 continuation updates once', async () => {
    const f = fixture(); f.mfa(); const r = await f.flow.begin('A','old','new');
    assert.equal(r.phase,'mfa'); assert.equal(f.writes(),0); if(r.phase !== 'mfa') throw Error('mfa expected');
    assert.equal((await f.flow.complete(r.continuation,'new')).phase,'mfa'); assert.equal(f.writes(),0);
    f.verified(); assert.equal((await f.flow.complete(r.continuation,'new')).phase,'update'); assert.equal(f.writes(),1);
});
for (const change of ['switchAccount','newLogin'] as const) test(`MFA continuation rejects ${change}`, async () => {
    const f = fixture(); f.mfa(); const r = await f.flow.begin('A','old','new');
    if(r.phase !== 'mfa') throw Error('mfa expected'); f.verified(); f[change]();
    await assert.rejects(f.flow.complete(r.continuation,'new'),/SESSION_CHANGED/); assert.equal(f.writes(),0);
});
test('assurance lookup failure fails closed', async () => {
    const f = fixture(); f.brokenAssurance(); await assert.rejects(f.flow.begin('A','old','new'),/unavailable/); assert.equal(f.writes(),0);
});
test('account change during assurance lookup never writes', async () => {
    const f = fixture(); const read=f.auth.mfa.getAuthenticatorAssuranceLevel;
    f.auth.mfa.getAuthenticatorAssuranceLevel=async()=>{f.switchAccount();return read();};
    await assert.rejects(f.flow.begin('A','old','new'),/SESSION_CHANGED/); assert.equal(f.writes(),0);
});
