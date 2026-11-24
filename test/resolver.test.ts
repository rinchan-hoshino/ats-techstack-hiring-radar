import { describe, expect, it } from 'vitest';
import { parseTargetInput, resolveTarget } from '../src/resolver.js';

describe('parseTargetInput', () => {
    it('parses Greenhouse URLs deterministically', () => {
        expect(parseTargetInput('https://boards.greenhouse.io/stripe')).toMatchObject({
            platform: 'greenhouse',
            slug: 'stripe',
        });
        expect(parseTargetInput('https://job-boards.greenhouse.io/anthropic/jobs/12345')).toMatchObject({
            platform: 'greenhouse',
            slug: 'anthropic',
        });
        expect(parseTargetInput('https://boards.greenhouse.io/embed/job_board?for=cloudflare')).toMatchObject({
            platform: 'greenhouse',
            slug: 'cloudflare',
        });
    });

    it('parses Lever, Ashby, and Workable URLs deterministically', () => {
        expect(parseTargetInput('https://jobs.lever.co/plaid')).toMatchObject({
            platform: 'lever',
            slug: 'plaid',
        });
        expect(parseTargetInput('https://jobs.ashbyhq.com/linear/some-role')).toMatchObject({
            platform: 'ashby',
            slug: 'linear',
        });
        expect(parseTargetInput('https://apply.workable.com/workable/')).toMatchObject({
            platform: 'workable',
            slug: 'workable',
        });
    });

    it('parses shorthand and object inputs', () => {
        expect(parseTargetInput('greenhouse:stripe')).toMatchObject({
            platform: 'greenhouse',
            slug: 'stripe',
        });
        expect(parseTargetInput('ashby:linear')).toMatchObject({
            platform: 'ashby',
            slug: 'linear',
        });
        expect(parseTargetInput({ platform: 'lever', slug: 'plaid' })).toMatchObject({
            platform: 'lever',
            slug: 'plaid',
        });
        expect(parseTargetInput('linear')).toMatchObject({
            platform: 'auto',
            slug: 'linear',
        });
    });
});

describe('resolveTarget', () => {
    it('auto-detects ATS platform via concurrent probe and prefers non-empty boards', async () => {
        const mockFetch: typeof fetch = async (input) => {
            const url = String(input);
            if (url.includes('api.lever.co')) {
                // Empty legacy Lever board
                return new Response(JSON.stringify([]), { status: 200 });
            }
            if (url.includes('api.ashbyhq.com')) {
                // Active Ashby board with jobs
                return new Response(JSON.stringify({ jobs: [{ id: '1' }, { id: '2' }] }), {
                    status: 200,
                });
            }
            return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
        };

        const resolved = await resolveTarget('linear', { fetchFn: mockFetch, timeoutMs: 2000 });
        expect(resolved.platform).toBe('ashby');
        expect(resolved.slug).toBe('linear');
        expect(resolved.autoDetected).toBe(true);
    });

    it('throws descriptive error when all 4 probes fail', async () => {
        const mockFetch: typeof fetch = async () =>
            new Response(JSON.stringify({ error: 'not found' }), { status: 404 });

        await expect(
            resolveTarget('nonexistent-co', { fetchFn: mockFetch, timeoutMs: 2000 }),
        ).rejects.toThrow(/Auto-detection failed for slug "nonexistent-co"/);
    });
});
