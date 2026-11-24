import { JobPostingSchema, type JobPosting } from '../schema.js';
import {
    extractCompensationFromText,
    extractTechStackSignals,
    htmlToPlainText,
    inferWorkplaceType,
    toIsoDateOrNull,
} from '../signals.js';
import type { AtsFetchOptions } from './types.js';

export interface GreenhouseJobRaw {
    id: number | string;
    title?: string;
    updated_at?: string;
    first_published?: string;
    absolute_url?: string;
    location?: { name?: string };
    departments?: Array<{ name?: string }>;
    offices?: Array<{ name?: string }>;
    content?: string;
}

export interface GreenhouseResponseRaw {
    jobs?: GreenhouseJobRaw[];
}

export function parseGreenhouseJobs(
    payload: GreenhouseResponseRaw,
    companySlug: string,
    maxDescriptionChars = 4000,
): JobPosting[] {
    const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const results: JobPosting[] = [];

    for (const raw of rawJobs) {
        if (!raw || !raw.title || !raw.absolute_url) continue;

        const location = raw.location?.name?.trim() || 'Unspecified';
        const department = raw.departments?.[0]?.name?.trim() || null;
        const officeNames = (raw.offices ?? []).map((o) => o.name ?? '').join(' ');
        const descriptionText = htmlToPlainText(raw.content, maxDescriptionChars);
        const fullTextForSignals = `${raw.title} ${descriptionText}`;

        const candidate: JobPosting = {
            id: `greenhouse:${companySlug}:${String(raw.id)}`,
            platform: 'greenhouse',
            companySlug,
            title: raw.title.trim(),
            department,
            team: null,
            location,
            workplaceType: inferWorkplaceType(officeNames, null, location),
            employmentType: null,
            compensation: extractCompensationFromText(descriptionText),
            techStackSignals: extractTechStackSignals(fullTextForSignals),
            publishedAt: toIsoDateOrNull(raw.first_published ?? raw.updated_at),
            applyUrl: raw.absolute_url,
            descriptionText,
        };

        const parsed = JobPostingSchema.safeParse(candidate);
        if (parsed.success) {
            results.push(parsed.data);
        }
    }

    return results;
}

export async function fetchGreenhouseJobs(
    slug: string,
    options: AtsFetchOptions = {},
): Promise<JobPosting[]> {
    const fetchFn = options.fetchFn ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15000;
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`;

    const res = await fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': 'apify-ats-jobs/1.0' },
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
        throw new Error(`Greenhouse API HTTP ${res.status} for slug "${slug}"`);
    }

    const data = (await res.json()) as GreenhouseResponseRaw;
    return parseGreenhouseJobs(data, slug, options.maxDescriptionChars);
}
