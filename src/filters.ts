import type { ActorInput, JobPosting } from './schema.js';

export function filterJobPostings(
    jobs: JobPosting[],
    options: Pick<ActorInput, 'keywordFilter' | 'remoteOnly' | 'departments'>,
): JobPosting[] {
    const keyword = options.keywordFilter?.trim().toLowerCase() || '';
    const departments = (options.departments ?? [])
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);

    return jobs.filter((job) => {
        if (options.remoteOnly && job.workplaceType !== 'remote') {
            return false;
        }

        if (departments.length > 0) {
            const dept = (job.department ?? '').toLowerCase();
            const team = (job.team ?? '').toLowerCase();
            const matchedDept = departments.some(
                (target) => dept.includes(target) || team.includes(target),
            );
            if (!matchedDept) return false;
        }

        if (keyword) {
            const inTitle = job.title.toLowerCase().includes(keyword);
            const inDesc = job.descriptionText.toLowerCase().includes(keyword);
            const inSignals = job.techStackSignals.some((s) => s.toLowerCase().includes(keyword));
            if (!inTitle && !inDesc && !inSignals) return false;
        }

        return true;
    });
}
