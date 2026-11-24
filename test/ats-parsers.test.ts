import { describe, expect, it } from 'vitest';
import { parseAshbyJobs } from '../src/ats/ashby.js';
import { parseGreenhouseJobs } from '../src/ats/greenhouse.js';
import { parseLeverJobs } from '../src/ats/lever.js';
import { fetchWorkableJobs, parseWorkableV1Jobs } from '../src/ats/workable.js';
import { filterJobPostings } from '../src/filters.js';

describe('ATS parsers', () => {
    it('parses Greenhouse jobs with HTML-encoded content and fallback compensation', () => {
        const jobs = parseGreenhouseJobs(
            {
                jobs: [
                    {
                        id: 42,
                        title: 'Senior Backend Engineer',
                        first_published: '2026-10-01T12:00:00Z',
                        absolute_url: 'https://boards.greenhouse.io/stripe/jobs/42',
                        location: { name: 'Remote - US' },
                        departments: [{ name: 'Engineering' }],
                        content:
                            '&lt;p&gt;We use Go, Kubernetes, and Postgres. Pay: $175,000 - $230,000/yr.&lt;/p&gt;',
                    },
                ],
            },
            'stripe',
        );

        expect(jobs).toHaveLength(1);
        expect(jobs[0]).toMatchObject({
            id: 'greenhouse:stripe:42',
            platform: 'greenhouse',
            companySlug: 'stripe',
            department: 'Engineering',
            workplaceType: 'remote',
            compensation: {
                min: 175000,
                max: 230000,
                currency: 'USD',
                interval: 'year',
            },
        });
        expect(jobs[0].techStackSignals).toEqual(
            expect.arrayContaining(['Go', 'Kubernetes', 'Postgres']),
        );
    });

    it('parses Lever jobs with structured salaryRange', () => {
        const jobs = parseLeverJobs(
            [
                {
                    id: 'abc-123',
                    text: 'Staff ML Engineer',
                    applyUrl: 'https://jobs.lever.co/plaid/abc-123/apply',
                    createdAt: 1700000000000,
                    workplaceType: 'hybrid',
                    categories: {
                        department: 'AI',
                        team: 'Core ML',
                        location: 'San Francisco, CA',
                        commitment: 'Full-time',
                    },
                    descriptionPlain: 'Build LLM pipelines with PyTorch and Ray.',
                    salaryRange: { min: 200000, max: 260000, currency: 'USD', interval: 'per-year' },
                    salaryDescriptionPlain: '$200,000 - $260,000',
                },
            ],
            'plaid',
        );

        expect(jobs).toHaveLength(1);
        expect(jobs[0]).toMatchObject({
            id: 'lever:plaid:abc-123',
            platform: 'lever',
            department: 'AI',
            team: 'Core ML',
            workplaceType: 'hybrid',
            employmentType: 'Full-time',
            compensation: {
                min: 200000,
                max: 260000,
                currency: 'USD',
                interval: 'per-year',
                rawText: '$200,000 - $260,000',
            },
        });
        expect(jobs[0].techStackSignals).toEqual(expect.arrayContaining(['LLM', 'PyTorch', 'Ray']));
    });

    it('parses Ashby jobs with summaryComponents compensation', () => {
        const jobs = parseAshbyJobs(
            {
                jobs: [
                    {
                        id: 'ash-1',
                        title: 'Product Engineer',
                        department: 'Product',
                        team: 'Desktop',
                        employmentType: 'FullTime',
                        location: 'San Francisco',
                        isRemote: true,
                        workplaceType: 'Remote',
                        publishedAt: '2026-09-15T08:00:00Z',
                        applyUrl: 'https://jobs.ashbyhq.com/linear/ash-1/application',
                        descriptionPlain: 'TypeScript, React, GraphQL, and Postgres.',
                        compensation: {
                            compensationTierSummary: '$180K – $240K • Offers Equity',
                            summaryComponents: [
                                {
                                    compensationType: 'Salary',
                                    interval: '1 YEAR',
                                    currencyCode: 'USD',
                                    minValue: 180000,
                                    maxValue: 240000,
                                },
                            ],
                        },
                    },
                ],
            },
            'linear',
        );

        expect(jobs).toHaveLength(1);
        expect(jobs[0]).toMatchObject({
            id: 'ashby:linear:ash-1',
            platform: 'ashby',
            workplaceType: 'remote',
            compensation: {
                min: 180000,
                max: 240000,
                currency: 'USD',
                interval: 'year',
                rawText: '$180K – $240K • Offers Equity',
            },
        });
        expect(jobs[0].techStackSignals).toEqual(
            expect.arrayContaining(['TypeScript', 'React', 'GraphQL', 'Postgres']),
        );
    });

    it('parses Workable v1 and falls back to v3 POST when v1 returns 404', async () => {
        const v1Jobs = parseWorkableV1Jobs(
            {
                jobs: [
                    {
                        title: 'DevOps Engineer',
                        shortcode: 'WK123',
                        department: 'Infrastructure',
                        telecommuting: true,
                        employment_type: 'Full-time',
                        country: 'Greece',
                        city: 'Athens',
                        application_url: 'https://apply.workable.com/workable/j/WK123/',
                        published_on: '2026-10-10',
                        description: '<p>AWS, Docker, Terraform</p>',
                    },
                ],
            },
            'workable',
        );
        expect(v1Jobs).toHaveLength(1);
        expect(v1Jobs[0].techStackSignals).toEqual(
            expect.arrayContaining(['AWS', 'Docker', 'Terraform']),
        );

        const mockFetch: typeof fetch = async (input, init) => {
            const url = String(input);
            if (url.includes('/api/v1/widget/')) {
                return new Response('Not found', { status: 404 });
            }
            if (url.includes('/api/v3/accounts/') && init?.method === 'POST') {
                return new Response(
                    JSON.stringify({
                        results: [
                            {
                                shortcode: 'V3JOB',
                                title: 'Rust Systems Engineer',
                                remote: true,
                                department: ['Engineering'],
                                type: 'Full-time',
                                published: '2026-10-12T00:00:00Z',
                                location: { country: 'United Kingdom', city: 'London' },
                            },
                        ],
                    }),
                    { status: 200 },
                );
            }
            return new Response('Error', { status: 500 });
        };

        const v3Jobs = await fetchWorkableJobs('demo', { fetchFn: mockFetch });
        expect(v3Jobs).toHaveLength(1);
        expect(v3Jobs[0]).toMatchObject({
            id: 'workable:demo:V3JOB',
            platform: 'workable',
            workplaceType: 'remote',
            techStackSignals: ['Rust'],
        });
    });

    it('filters jobs by remoteOnly, departments, and keywordFilter', () => {
        const sample = parseGreenhouseJobs(
            {
                jobs: [
                    {
                        id: 1,
                        title: 'Remote Rust Engineer',
                        absolute_url: 'https://boards.greenhouse.io/x/jobs/1',
                        location: { name: 'Remote' },
                        departments: [{ name: 'Platform Engineering' }],
                        content: '<p>Rust and Kafka</p>',
                    },
                    {
                        id: 2,
                        title: 'Onsite Account Executive',
                        absolute_url: 'https://boards.greenhouse.io/x/jobs/2',
                        location: { name: 'New York, NY' },
                        departments: [{ name: 'Sales' }],
                        content: '<p>Salesforce</p>',
                    },
                ],
            },
            'x',
        );

        const filtered = filterJobPostings(sample, {
            remoteOnly: true,
            departments: ['engineering'],
            keywordFilter: 'Kafka',
        });
        expect(filtered).toHaveLength(1);
        expect(filtered[0].id).toBe('greenhouse:x:1');
    });
});
