import { JobPostingSchema, type Compensation, type JobPosting } from '../schema.js';
import {
    extractCompensationFromText,
    extractTechStackSignals,
    htmlToPlainText,
    inferWorkplaceType,
    toIsoDateOrNull,
} from '../signals.js';
import type { AtsFetchOptions } from './types.js';

export interface LeverPostingRaw {
    id: string;
    text?: string;
    hostedUrl?: string;
    applyUrl?: string;
    createdAt?: number;
    workplaceType?: string;
    categories?: {
        commitment?: string;
        department?: string;
        location?: string;
        team?: string;
        allLocations?: string[];
    };
    descriptionPlain?: string;
    description?: string;
    lists?: Array<{ text?: string; content?: string }>;
    additionalPlain?: string;
    salaryRange?: {
        min?: number;
        max?: number;
        currency?: string;
        interval?: string;
    };
    salaryDescriptionPlain?: string;
}

function buildLeverCompensation(raw: LeverPostingRaw, descriptionText: string): Compensation {
    const sr = raw.salaryRange;
    if (sr && (typeof sr.min === 'number' || typeof sr.max === 'number')) {
        return {
            min: typeof sr.min === 'number' ? sr.min : null,
            max: typeof sr.max === 'number' ? sr.max : null,
            currency: sr.currency?.trim() || null,
            interval: sr.interval?.trim() || null,
            rawText: raw.salaryDescriptionPlain?.trim() || null,
        };
    }

    if (raw.salaryDescriptionPlain) {
        const parsed = extractCompensationFromText(raw.salaryDescriptionPlain);
        if (parsed.min !== null || parsed.max !== null) {
            return parsed;
        }
    }

    return extractCompensationFromText(descriptionText);
}

export function parseLeverJobs(
    payload: LeverPostingRaw[],
    companySlug: string,
    maxDescriptionChars = 4000,
): JobPosting[] {
    const rawJobs = Array.isArray(payload) ? payload : [];
    const results: JobPosting[] = [];

    for (const raw of rawJobs) {
        const applyUrl = raw?.applyUrl || raw?.hostedUrl;
        if (!raw || !raw.text || !applyUrl) continue;

        const location =
            raw.categories?.location?.trim() ||
            raw.categories?.allLocations?.[0]?.trim() ||
            'Unspecified';

        const listSections = (raw.lists ?? [])
            .map((l) => `${l.text ?? ''} ${htmlToPlainText(l.content, maxDescriptionChars)}`)
            .join(' ');
        const baseDesc = raw.descriptionPlain
            ? raw.descriptionPlain.replace(/\s+/g, ' ').trim()
            : htmlToPlainText(raw.description, maxDescriptionChars);
        const combinedDesc = [baseDesc, listSections, raw.additionalPlain ?? '']
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
        const descriptionText =
            combinedDesc.length <= maxDescriptionChars
                ? combinedDesc
                : `${combinedDesc.slice(0, Math.max(0, maxDescriptionChars - 3)).trimEnd()}...`;

        const candidate: JobPosting = {
            id: `lever:${companySlug}:${String(raw.id)}`,
            platform: 'lever',
            companySlug,
            title: raw.text.trim(),
            department: raw.categories?.department?.trim() || null,
            team: raw.categories?.team?.trim() || null,
            location,
            workplaceType: inferWorkplaceType(raw.workplaceType, null, location),
            employmentType: raw.categories?.commitment?.trim() || null,
            compensation: buildLeverCompensation(raw, combinedDesc),
            techStackSignals: extractTechStackSignals(`${raw.text} ${combinedDesc}`),
            publishedAt: toIsoDateOrNull(raw.createdAt),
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

export async function fetchLeverJobs(
    slug: string,
    options: AtsFetchOptions = {},
): Promise<JobPosting[]> {
    const fetchFn = options.fetchFn ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15000;
    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;

    const res = await fetchFn(url, {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': 'apify-ats-jobs/1.0' },
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
        throw new Error(`Lever API HTTP ${res.status} for slug "${slug}"`);
    }

    const data = (await res.json()) as LeverPostingRaw[];
    return parseLeverJobs(data, slug, options.maxDescriptionChars);
}
