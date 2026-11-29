import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createFanCounter } from '../fan-count.ts';

function setup(answers: (number | null | Error)[], ttl = 1_000) {
    let now = 0;
    let calls = 0;
    const read = async () => {
        const answer = answers[Math.min(calls, answers.length - 1)];
        calls++;
        if (answer instanceof Error) throw answer;
        return answer;
    };
    return {
        count: createFanCounter(read, ttl, () => now),
        advance: (ms: number) => {
            now += ms;
        },
        calls: () => calls,
    };
}

describe('createFanCounter', () => {
    test('reads once per window', async () => {
        const s = setup([1_200, 1_300]);
        assert.equal(await s.count(), 1_200);
        s.advance(999);
        assert.equal(await s.count(), 1_200);
        assert.equal(s.calls(), 1);
        s.advance(1);
        assert.equal(await s.count(), 1_300);
        assert.equal(s.calls(), 2);
    });

    test('one read for many simultaneous visitors', async () => {
        const s = setup([500]);
        const all = await Promise.all(Array.from({ length: 200 }, () => s.count()));
        assert.deepEqual(new Set(all), new Set([500]));
        assert.equal(s.calls(), 1);
    });

    test('null while the API has never answered, without hammering it', async () => {
        const s = setup([new Error('down'), null, 42]);
        assert.equal(await s.count(), null);
        assert.equal(await s.count(), null);
        assert.equal(s.calls(), 1, 'the failure is remembered for the window');
        s.advance(1_000);
        assert.equal(await s.count(), null);
        s.advance(1_000);
        assert.equal(await s.count(), 42);
    });

    test('keeps the last known number when the API fails later', async () => {
        const s = setup([3_000, new Error('down')]);
        assert.equal(await s.count(), 3_000);
        s.advance(1_000);
        assert.equal(await s.count(), 3_000);
    });

    test('never goes down, and ignores nonsense', async () => {
        const s = setup([2_000, 1_990, Number.NaN, -5, 2_001.9]);
        assert.equal(await s.count(), 2_000);
        for (const expected of [2_000, 2_000, 2_000, 2_001]) {
            s.advance(1_000);
            assert.equal(await s.count(), expected);
        }
    });
});
