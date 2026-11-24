import type { AtsPlatform, JobPosting } from '../schema.js';

export interface AtsFetchOptions {
    maxDescriptionChars?: number;
    timeoutMs?: number;
    fetchFn?: typeof fetch;
}

export type AtsFetcher = (
    slug: string,
    options?: AtsFetchOptions,
) => Promise<JobPosting[]>;

export interface AtsModule {
    platform: AtsPlatform;
    fetchJobs: AtsFetcher;
}
