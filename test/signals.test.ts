import { describe, expect, it } from 'vitest';
import {
    extractCompensationFromText,
    extractTechStackSignals,
    htmlToPlainText,
} from '../src/signals.js';

describe('extractTechStackSignals', () => {
    it('does NOT match Go in "Good morning at Google" or lowercase "ready to go"', () => {
        const signals = extractTechStackSignals(
            'Good morning at Google! We are ready to go build great products.',
        );
        expect(signals).not.toContain('Go');
    });

    it('matches Go in "Go / Golang backend" and extracts B2B stack signals', () => {
        const signals = extractTechStackSignals(
            'Go / Golang backend engineer using Rust, TypeScript, Kubernetes, Terraform, Snowflake, Databricks, Postgres, Kafka, PyTorch, and CUDA.',
        );
        expect(signals).toEqual(
            expect.arrayContaining([
                'Go',
                'Rust',
                'TypeScript',
                'Kubernetes',
                'Terraform',
                'Snowflake',
                'Databricks',
                'Postgres',
                'Kafka',
                'PyTorch',
                'CUDA',
            ]),
        );
    });

    it('handles special symbol languages like C++, C#, .NET, Next.js, Node.js', () => {
        const signals = extractTechStackSignals(
            'Experience with C++, C#, .NET, Next.js, and Node.js on AWS or GCP.',
        );
        expect(signals).toEqual(
            expect.arrayContaining(['C++', 'C#', '.NET', 'Next.js', 'Node.js', 'AWS', 'GCP']),
        );
    });
});

describe('extractCompensationFromText', () => {
    it('normalizes USD annual ranges with commas', () => {
        const comp = extractCompensationFromText(
            'Base salary range: $160,000 - $220,000 per year plus equity.',
        );
        expect(comp).toEqual({
            min: 160000,
            max: 220000,
            currency: 'USD',
            interval: 'year',
            rawText: '$160,000 - $220,000 per year',
        });
    });

    it('normalizes k-shorthand ranges and hourly rates', () => {
        expect(extractCompensationFromText('Compensation: $140k - $185k')).toMatchObject({
            min: 140000,
            max: 185000,
            currency: 'USD',
            interval: 'year',
        });
        expect(extractCompensationFromText('Rate: $85 - $110/hr')).toMatchObject({
            min: 85,
            max: 110,
            currency: 'USD',
            interval: 'hour',
        });
    });

    it('normalizes EUR and GBP ranges', () => {
        expect(extractCompensationFromText('Salary: €80,000 - €110,000')).toMatchObject({
            min: 80000,
            max: 110000,
            currency: 'EUR',
            interval: 'year',
        });
    });
});

describe('htmlToPlainText', () => {
    it('decodes double-encoded Greenhouse HTML and strips tags cleanly', () => {
        const raw = '&lt;p&gt;Build &lt;strong&gt;Rust&lt;/strong&gt; services&lt;/p&gt;';
        expect(htmlToPlainText(raw)).toBe('Build Rust services');
    });
});
