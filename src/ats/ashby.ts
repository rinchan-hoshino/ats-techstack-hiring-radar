import { JobPostingSchema, type Compensation, type JobPosting } from '../schema.js';
import {
    extractCompensationFromText,
    extractTechStackSignals,
    htmlToPlainText,
    inferWorkplaceType,
    toIsoDateOrNull,
} from '../signals.js';
import type { AtsFetchOptions } from './types.js';

export interface AshbyCompensationComponentRaw {
    compensationType?: string;
    interval?: string;
    currencyCode?: string;
    minValue?: number;
    maxValue?: number;
}

export interface AshbyJobRaw {
    id: string;
    title?: string;
    department?: string;
    team?: string;
    employmentType?: string;
    location?: string;
    isRemote?: boolean;
    workplaceType?: string;
    publishedAt?: string;
    jobUrl?: string;
    applyUrl?: string;
    descriptionPlain?: string;
    descriptionHtml?: string;
    compensation?: {
        compensationTierSummary?: string;
        scrapeableCompensationSalarySummary?: string;
        summaryComponents?: AshbyCompensationComponentRaw[];
    };
}

export interface AshbyResponseRaw {
    jobs?: AshbyJobRaw[];
}

function buildAshbyCompensation(raw: AshbyJobRaw, descriptionText: string): Compensation {
    const comp = raw.compensation;
    const rawText =
        comp?.scrapeableCompensationSalarySummary?.trim() ||
        comp?.compensationTierSummary?.trim() ||
        null;

    const components = comp?.summaryComponents ?? [];
    const salaryComp =
        components.find((c) => c.compensationType?.toLowerCase() === 'salary') ?? components[0];

    if (salaryComp && (typeof salaryComp.minValue === 'number' || typeof salaryComp.maxValue === 'number')) {
        return {
            min: typeof salaryComp.minValue === 'number' ? salaryComp.minValue : null,
            max: typeof salaryComp.maxValue === 'number' ? salaryComp.maxValue : null,
            currency: salaryComp.currencyCode?.trim() || null,
            interval: salaryComp.interval?.toLowerCase().replace(/^1\s*/, '') || null,
            rawText,
        };
    }

    if (rawText) {
        const fromRaw = extractCompensationFromText(rawText);
        if (fromRaw.min !== null || fromRaw.max !== null) {
            return { ...fromRaw, rawText };
        }
    }

    return extractCompensationFromText(descriptionText);
}

export function parseAshbyJobs(
    payload: AshbyResponseRaw,
    companySlug: string,
    maxDescriptionChars = 4000,
): JobPosting[] {
    const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const results: JobPosting[] = [];

    for (const raw of rawJobs) {
        const applyUrl = raw?.applyUrl || raw?.jobUrl;
        if (!raw || !raw.title || !applyUrl) continue;

        const location = raw.location?.trim() || 'Unspecified';
        const fullPlain = raw.descriptionPlain
            ? raw.descriptionPlain.replace(/\s+/g, ' ').trim()
            : htmlToPlainText(raw.descriptionHtml, maxDescriptionChars);
        const descriptionText =
            fullPlain.length <= maxDescriptionChars
                ? fullPlain
                : `${fullPlain.slice(0, Math.max(0, maxDescriptionChars - 3)).trimEnd()}...`;

        const candidate: JobPosting = {
            id: `ashby:${companySlug}:${String(raw.id)}`,
            platform: 'ashby',
            companySlug,
            title: raw.title.trim(),
            department: raw.department?.trim() || null,
            team: raw.team?.trim() || null,
            location,
            workplaceType: inferWorkplaceType(raw.workplaceType, raw.isRemote ?? null, location),
            employmentType: raw.employmentType?.trim() || null,
            compensation: buildAshbyCompensation(raw, fullPlain),
            techStackSignals: extractTechStackSignals(`${raw.title} ${fullPlain}`),
            publishedAt: toIsoDateOrNull(raw.publishedAt),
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

export async function fetchAshbyJobs(
    slug: string,
    options: AtsFetchOptions = {},
): Promise<JobPosting[]> {
    const fetchFn = options.fetchFn ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15000;
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`;

    const res = await fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': 'apify-ats-jobs/1.0' },
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
        throw new Error(`Ashby API HTTP ${res.status} for slug "${slug}"`);
    }

    const data = (await res.json()) as AshbyResponseRaw;
    return parseAshbyJobs(data, slug, options.maxDescriptionChars);
}
