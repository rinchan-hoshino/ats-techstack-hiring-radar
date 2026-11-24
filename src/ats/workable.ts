import { JobPostingSchema, type JobPosting } from '../schema.js';
import {
    extractCompensationFromText,
    extractTechStackSignals,
    htmlToPlainText,
    inferWorkplaceType,
    toIsoDateOrNull,
} from '../signals.js';
import type { AtsFetchOptions } from './types.js';

export interface WorkableV1JobRaw {
    title?: string;
    shortcode?: string;
    code?: string;
    employment_type?: string;
    telecommuting?: boolean;
    department?: string;
    url?: string;
    application_url?: string;
    published_on?: string;
    created_at?: string;
    country?: string;
    city?: string;
    state?: string;
    location?: { country?: string; city?: string; region?: string };
    description?: string;
    requirements?: string;
    benefits?: string;
}

export interface WorkableV1ResponseRaw {
    jobs?: WorkableV1JobRaw[];
}

export interface WorkableV3JobRaw {
    id?: string | number;
    shortcode?: string;
    title?: string;
    remote?: boolean;
    workplace?: string;
    department?: string[];
    type?: string;
    published?: string;
    location?: { country?: string; city?: string; region?: string };
}

export interface WorkableV3ResponseRaw {
    results?: WorkableV3JobRaw[];
}

function formatWorkableLocation(loc?: { city?: string; region?: string; country?: string }, city?: string, state?: string, country?: string): string {
    const parts = [
        city || loc?.city,
        state || loc?.region,
        country || loc?.country,
    ]
        .map((p) => p?.trim())
        .filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Unspecified';
}

export function parseWorkableV1Jobs(
    payload: WorkableV1ResponseRaw,
    companySlug: string,
    maxDescriptionChars = 4000,
): JobPosting[] {
    const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const results: JobPosting[] = [];

    for (const raw of rawJobs) {
        const shortcode = raw?.shortcode || raw?.code;
        const applyUrl =
            raw?.application_url ||
            raw?.url ||
            (shortcode ? `https://apply.workable.com/${encodeURIComponent(companySlug)}/j/${shortcode}/` : null);

        if (!raw || !raw.title || !applyUrl) continue;

        const location = formatWorkableLocation(raw.location, raw.city, raw.state, raw.country);
        const combinedHtml = [raw.description, raw.requirements, raw.benefits]
            .filter(Boolean)
            .join(' ');
        const descriptionText = htmlToPlainText(combinedHtml, maxDescriptionChars);

        const candidate: JobPosting = {
            id: `workable:${companySlug}:${String(shortcode ?? raw.title)}`,
            platform: 'workable',
            companySlug,
            title: raw.title.trim(),
            department: raw.department?.trim() || null,
            team: null,
            location,
            workplaceType: inferWorkplaceType(null, raw.telecommuting ?? null, location),
            employmentType: raw.employment_type?.trim() || null,
            compensation: extractCompensationFromText(descriptionText),
            techStackSignals: extractTechStackSignals(`${raw.title} ${descriptionText}`),
            publishedAt: toIsoDateOrNull(raw.published_on ?? raw.created_at),
            applyUrl,
            descriptionText,
        };

        const parsed = JobPostingSchema.safeParse(candidate);
        if (parsed.success) {
            results.push(parsed.data);
        }
    }

    return results;
}

export function parseWorkableV3Jobs(
    payload: WorkableV3ResponseRaw,
    companySlug: string,
): JobPosting[] {
    const rawJobs = Array.isArray(payload?.results) ? payload.results : [];
    const results: JobPosting[] = [];

    for (const raw of rawJobs) {
        const shortcode = raw?.shortcode ?? (raw?.id !== undefined ? String(raw.id) : null);
        if (!raw || !raw.title || !shortcode) continue;

        const location = formatWorkableLocation(raw.location);
        const applyUrl = `https://apply.workable.com/${encodeURIComponent(companySlug)}/j/${encodeURIComponent(shortcode)}/`;

        const candidate: JobPosting = {
            id: `workable:${companySlug}:${shortcode}`,
            platform: 'workable',
            companySlug,
            title: raw.title.trim(),
            department: raw.department?.[0]?.trim() || null,
            team: null,
            location,
            workplaceType: inferWorkplaceType(raw.workplace, raw.remote ?? null, location),
            employmentType: raw.type?.trim() || null,
            compensation: { min: null, max: null, currency: null, interval: null, rawText: null },
            techStackSignals: extractTechStackSignals(raw.title),
            publishedAt: toIsoDateOrNull(raw.published),
            applyUrl,
            descriptionText: '',
        };

        const parsed = JobPostingSchema.safeParse(candidate);
        if (parsed.success) {
            results.push(parsed.data);
        }
    }

    return results;
}

export async function fetchWorkableJobs(
    slug: string,
    options: AtsFetchOptions = {},
): Promise<JobPosting[]> {
    const fetchFn = options.fetchFn ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15000;
    const encoded = encodeURIComponent(slug);

    const v1Url = `https://apply.workable.com/api/v1/widget/accounts/${encoded}?details=true`;
    const v1Res = await fetchFn(v1Url, {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': 'apify-ats-jobs/1.0' },
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (v1Res.ok) {
        const data = (await v1Res.json()) as WorkableV1ResponseRaw;
        return parseWorkableV1Jobs(data, slug, options.maxDescriptionChars);
    }

    // Fallback to v3 POST jobs endpoint
    const v3Url = `https://apply.workable.com/api/v3/accounts/${encoded}/jobs`;
    const v3Res = await fetchFn(v3Url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': 'apify-ats-jobs/1.0',
        },
        body: JSON.stringify({ query: '', location: [], department: [], worktype: [], remote: [] }),
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!v3Res.ok) {
        throw new Error(
            `Workable API HTTP ${v1Res.status} (v1) / HTTP ${v3Res.status} (v3) for slug "${slug}"`,
        );
    }

    const v3Data = (await v3Res.json()) as WorkableV3ResponseRaw;
    return parseWorkableV3Jobs(v3Data, slug);
}
