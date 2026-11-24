import type { AtsPlatform, JobPosting } from '../schema.js';
import { fetchAshbyJobs } from './ashby.js';
import { fetchGreenhouseJobs } from './greenhouse.js';
import { fetchLeverJobs } from './lever.js';
import type { AtsFetchOptions } from './types.js';
import { fetchWorkableJobs } from './workable.js';

export async function fetchAtsJobs(
    platform: AtsPlatform,
    slug: string,
    options: AtsFetchOptions = {},
): Promise<JobPosting[]> {
    switch (platform) {
        case 'greenhouse':
            return fetchGreenhouseJobs(slug, options);
        case 'lever':
            return fetchLeverJobs(slug, options);
        case 'ashby':
            return fetchAshbyJobs(slug, options);
        case 'workable':
            return fetchWorkableJobs(slug, options);
    }
}
