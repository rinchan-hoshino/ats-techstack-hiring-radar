import { z } from 'zod';

export const AtsPlatformSchema = z.enum(['greenhouse', 'lever', 'ashby', 'workable']);
export type AtsPlatform = z.infer<typeof AtsPlatformSchema>;

export const TargetPlatformHintSchema = z.enum([
    'greenhouse',
    'lever',
    'ashby',
    'workable',
    'auto',
]);
export type TargetPlatformHint = z.infer<typeof TargetPlatformHintSchema>;

export const TargetObjectSchema = z.object({
    platform: TargetPlatformHintSchema.optional().default('auto'),
    slug: z.string().trim().min(1, 'Target slug must not be empty'),
});

export const TargetInputSchema = z.union([
    z.string().trim().min(1, 'Target string must not be empty'),
    TargetObjectSchema,
]);
export type TargetInput = z.infer<typeof TargetInputSchema>;

export const ActorInputSchema = z.object({
    targets: z.array(TargetInputSchema).min(1, 'At least one target is required'),
    keywordFilter: z.string().trim().optional(),
    remoteOnly: z.boolean().optional().default(false),
    departments: z.array(z.string().trim().min(1)).optional(),
    maxItemsPerCompany: z.number().int().min(1).max(1000).optional().default(50),
    maxTotalItems: z.number().int().min(1).max(5000).optional().default(200),
    maxDescriptionChars: z.number().int().min(200).max(20000).optional().default(4000),
    failOnEmpty: z.boolean().optional().default(true),
});
export type ActorInput = z.infer<typeof ActorInputSchema>;

export const WorkplaceTypeSchema = z.enum(['remote', 'hybrid', 'onsite', 'unknown']);
export type WorkplaceType = z.infer<typeof WorkplaceTypeSchema>;

export const CompensationSchema = z.object({
    min: z.number().nullable(),
    max: z.number().nullable(),
    currency: z.string().nullable(),
    interval: z.string().nullable(),
    rawText: z.string().nullable(),
});
export type Compensation = z.infer<typeof CompensationSchema>;

export const JobPostingSchema = z.object({
    id: z.string().min(1),
    platform: AtsPlatformSchema,
    companySlug: z.string().min(1),
    title: z.string().min(1),
    department: z.string().nullable(),
    team: z.string().nullable(),
    location: z.string(),
    workplaceType: WorkplaceTypeSchema,
    employmentType: z.string().nullable(),
    compensation: CompensationSchema,
    techStackSignals: z.array(z.string()),
    publishedAt: z.string().nullable(),
    applyUrl: z.string().url(),
    descriptionText: z.string(),
});
export type JobPosting = z.infer<typeof JobPostingSchema>;

export interface TargetRunSummary {
    input: string;
    platform: AtsPlatform | null;
    companySlug: string | null;
    status: 'ok' | 'empty' | 'error';
    fetchedCount: number;
    filteredCount: number;
    pushedCount: number;
    error: string | null;
}

export interface RunSummary {
    startedAt: string;
    finishedAt: string;
    durationMs: number;
    totalTargets: number;
    succeededTargets: number;
    failedTargets: number;
    totalJobsPushed: number;
    targets: TargetRunSummary[];
}
