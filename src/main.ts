import { Actor, log } from 'apify';
import { fetchAtsJobs } from './ats/index.js';
import { filterJobPostings } from './filters.js';
import { parseTargetInput, resolveTarget } from './resolver.js';
import {
    ActorInputSchema,
    type JobPosting,
    type RunSummary,
    type TargetInput,
    type TargetRunSummary,
} from './schema.js';

async function processTarget(
    rawTarget: TargetInput,
    maxDescriptionChars: number,
    filters: {
        keywordFilter?: string;
        remoteOnly: boolean;
        departments?: string[];
        maxItemsPerCompany: number;
    },
): Promise<{ jobs: JobPosting[]; summary: TargetRunSummary }> {
    const parsed = parseTargetInput(rawTarget);
    try {
        const resolved = await resolveTarget(rawTarget);
        const fetched = await fetchAtsJobs(resolved.platform, resolved.slug, {
            maxDescriptionChars,
        });
        const filtered = filterJobPostings(fetched, filters);
        const capped = filtered.slice(0, filters.maxItemsPerCompany);

        log.info(
            `[${resolved.platform}:${resolved.slug}]${resolved.autoDetected ? ' (auto-detected)' : ''} fetched=${fetched.length}, filtered=${filtered.length}, capped=${capped.length}`,
        );

        return {
            jobs: capped,
            summary: {
                input: parsed.rawInput,
                platform: resolved.platform,
                companySlug: resolved.slug,
                status: capped.length > 0 ? 'ok' : 'empty',
                fetchedCount: fetched.length,
                filteredCount: filtered.length,
                pushedCount: capped.length,
                error: null,
            },
        };
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        log.warning(`Target "${parsed.rawInput}" failed: ${message}`);
        return {
            jobs: [],
            summary: {
                input: parsed.rawInput,
                platform: parsed.platform === 'auto' ? null : parsed.platform,
                companySlug: parsed.slug,
                status: 'error',
                fetchedCount: 0,
                filteredCount: 0,
                pushedCount: 0,
                error: message,
            },
        };
    }
}

await Actor.init();

try {
    const startedAt = new Date();
    const rawInput = await Actor.getInput();
    if (!rawInput) {
        throw new Error('Actor input is missing. Provide { "targets": [...] }.');
    }

    const input = ActorInputSchema.parse(rawInput);
    log.info(`Starting B2B Multi-ATS Aggregator for ${input.targets.length} target(s)...`);

    const targetResults = await Promise.all(
        input.targets.map((target) =>
            processTarget(target, input.maxDescriptionChars, {
                keywordFilter: input.keywordFilter,
                remoteOnly: input.remoteOnly,
                departments: input.departments,
                maxItemsPerCompany: input.maxItemsPerCompany,
            }),
        ),
    );

    const allJobs: JobPosting[] = [];
    const targetSummaries: TargetRunSummary[] = [];

    for (const res of targetResults) {
        const remaining = input.maxTotalItems - allJobs.length;
        if (remaining <= 0) {
            targetSummaries.push({
                ...res.summary,
                pushedCount: 0,
            });
            continue;
        }
        const slice = res.jobs.slice(0, remaining);
        allJobs.push(...slice);
        targetSummaries.push({
            ...res.summary,
            pushedCount: slice.length,
        });
    }

    if (allJobs.length > 0) {
        await Actor.pushData(allJobs);
    }

    const finishedAt = new Date();
    const runSummary: RunSummary = {
        startedAt: startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        totalTargets: input.targets.length,
        succeededTargets: targetSummaries.filter((t) => t.status === 'ok').length,
        failedTargets: targetSummaries.filter((t) => t.status === 'error').length,
        totalJobsPushed: allJobs.length,
        targets: targetSummaries,
    };

    await Actor.setValue('RUN_SUMMARY', runSummary);
    log.info(
        `Run complete: pushed ${runSummary.totalJobsPushed} jobs across ${runSummary.succeededTargets}/${runSummary.totalTargets} targets in ${runSummary.durationMs}ms.`,
    );

    if (input.failOnEmpty && allJobs.length === 0) {
        await Actor.fail(
            'All targets failed or returned 0 valid job postings. Check RUN_SUMMARY in Key-Value Store.',
        );
    } else {
        await Actor.exit();
    }
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log.error(`Actor failed: ${message}`);
    await Actor.fail(message);
}
