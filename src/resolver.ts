import type { AtsPlatform, TargetInput, TargetPlatformHint } from './schema.js';

export interface ParsedTarget {
    platform: TargetPlatformHint;
    slug: string;
    rawInput: string;
}

export interface ResolvedTarget {
    platform: AtsPlatform;
    slug: string;
    rawInput: string;
    autoDetected: boolean;
}

export interface ResolveOptions {
    timeoutMs?: number;
    fetchFn?: typeof fetch;
}

const VALID_PLATFORMS = new Set<string>(['greenhouse', 'lever', 'ashby', 'workable', 'auto']);

function extractFirstPathSegment(pathname: string): string | null {
    const segments = pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
    return segments[0] ?? null;
}

export function parseTargetInput(input: TargetInput): ParsedTarget {
    if (typeof input !== 'string') {
        return {
            platform: input.platform ?? 'auto',
            slug: input.slug.trim(),
            rawInput: `${input.platform ?? 'auto'}:${input.slug.trim()}`,
        };
    }

    const trimmed = input.trim();
    if (!trimmed) {
        throw new Error('Target input cannot be empty');
    }

    // Check URL format
    if (/^https?:\/\//i.test(trimmed)) {
        let url: URL;
        try {
            url = new URL(trimmed);
        } catch {
            throw new Error(`Invalid target URL: ${trimmed}`);
        }
        const host = url.hostname.toLowerCase();

        if (host.endsWith('greenhouse.io')) {
            const forParam = url.searchParams.get('for')?.trim();
            const slug = forParam || extractFirstPathSegment(url.pathname);
            if (!slug) throw new Error(`Could not extract Greenhouse board slug from URL: ${trimmed}`);
            return { platform: 'greenhouse', slug, rawInput: trimmed };
        }

        if (host.endsWith('lever.co')) {
            const slug = extractFirstPathSegment(url.pathname);
            if (!slug) throw new Error(`Could not extract Lever company slug from URL: ${trimmed}`);
            return { platform: 'lever', slug, rawInput: trimmed };
        }

        if (host.endsWith('ashbyhq.com')) {
            const slug = extractFirstPathSegment(url.pathname);
            if (!slug) throw new Error(`Could not extract Ashby company slug from URL: ${trimmed}`);
            return { platform: 'ashby', slug, rawInput: trimmed };
        }

        if (host.endsWith('workable.com')) {
            const slug = extractFirstPathSegment(url.pathname);
            if (!slug) throw new Error(`Could not extract Workable company slug from URL: ${trimmed}`);
            return { platform: 'workable', slug, rawInput: trimmed };
        }

        throw new Error(`Unsupported ATS host "${host}" in target URL: ${trimmed}`);
    }

    // Check shorthand format: "<platform>:<slug>"
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx > 0) {
        const prefix = trimmed.slice(0, colonIdx).trim().toLowerCase();
        const slug = trimmed.slice(colonIdx + 1).trim();
        if (VALID_PLATFORMS.has(prefix)) {
            if (!slug) throw new Error(`Missing slug in target shorthand: ${trimmed}`);
            return {
                platform: prefix as TargetPlatformHint,
                slug,
                rawInput: trimmed,
            };
        }
    }

    // Bare slug -> auto-detect
    return {
        platform: 'auto',
        slug: trimmed,
        rawInput: trimmed,
    };
}

interface ProbeResult {
    platform: AtsPlatform;
    jobCount: number;
}

async function probePlatform(
    platform: AtsPlatform,
    slug: string,
    timeoutMs: number,
    fetchFn: typeof fetch,
): Promise<ProbeResult | null> {
    const encoded = encodeURIComponent(slug);
    let url: string;
    switch (platform) {
        case 'greenhouse':
            url = `https://boards-api.greenhouse.io/v1/boards/${encoded}/jobs?content=false`;
            break;
        case 'lever':
            url = `https://api.lever.co/v0/postings/${encoded}?mode=json`;
            break;
        case 'ashby':
            url = `https://api.ashbyhq.com/posting-api/job-board/${encoded}`;
            break;
        case 'workable':
            url = `https://apply.workable.com/api/v1/widget/accounts/${encoded}?details=false`;
            break;
    }

    try {
        const res = await fetchFn(url, {
            method: 'GET',
            headers: { Accept: 'application/json', 'User-Agent': 'apify-ats-jobs/1.0' },
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) return null;
        const data: unknown = await res.json();

        if (platform === 'lever') {
            if (Array.isArray(data)) {
                return { platform, jobCount: data.length };
            }
            return null;
        }

        if (
            data &&
            typeof data === 'object' &&
            'jobs' in data &&
            Array.isArray((data as { jobs: unknown }).jobs)
        ) {
            return { platform, jobCount: (data as { jobs: unknown[] }).jobs.length };
        }
        return null;
    } catch {
        return null;
    }
}

export async function resolveTarget(
    input: TargetInput,
    options: ResolveOptions = {},
): Promise<ResolvedTarget> {
    const parsed = parseTargetInput(input);
    if (parsed.platform !== 'auto') {
        return {
            platform: parsed.platform,
            slug: parsed.slug,
            rawInput: parsed.rawInput,
            autoDetected: false,
        };
    }

    const timeoutMs = options.timeoutMs ?? 4500;
    const fetchFn = options.fetchFn ?? fetch;
    const platforms: AtsPlatform[] = ['greenhouse', 'lever', 'ashby', 'workable'];

    const results = await Promise.all(
        platforms.map((platform) => probePlatform(platform, parsed.slug, timeoutMs, fetchFn)),
    );

    const valid = results.filter((r): r is ProbeResult => r !== null);
    if (valid.length === 0) {
        throw new Error(
            `Auto-detection failed for slug "${parsed.slug}": no active board found on Greenhouse, Lever, Ashby, or Workable`,
        );
    }

    // Prefer a board that actually has open jobs over an empty 200 response
    valid.sort((a, b) => b.jobCount - a.jobCount);
    return {
        platform: valid[0].platform,
        slug: parsed.slug,
        rawInput: parsed.rawInput,
        autoDetected: true,
    };
}
