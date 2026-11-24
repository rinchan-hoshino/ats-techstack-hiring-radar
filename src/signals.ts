import * as cheerio from 'cheerio';
import type { Compensation, WorkplaceType } from './schema.js';

interface SignalRule {
    label: string;
    pattern: RegExp;
}

/**
 * Deterministic B2B tech-stack & buyer-intent dictionary (~65 signals).
 * Uses lookaround word boundaries so substrings like "Go" never match "Google" or "Good".
 */
const TECH_STACK_RULES: SignalRule[] = [
    // Languages
    { label: 'Rust', pattern: /(?<![A-Za-z0-9_])Rust(?![A-Za-z0-9_])/i },
    { label: 'Go', pattern: /(?<![A-Za-z0-9_])(?:Go|Golang)(?![A-Za-z0-9_])/ },
    { label: 'TypeScript', pattern: /(?<![A-Za-z0-9_])TypeScript(?![A-Za-z0-9_])/i },
    { label: 'JavaScript', pattern: /(?<![A-Za-z0-9_])JavaScript(?![A-Za-z0-9_])/i },
    { label: 'Python', pattern: /(?<![A-Za-z0-9_])Python(?![A-Za-z0-9_])/i },
    { label: 'Java', pattern: /(?<![A-Za-z0-9_])Java(?![A-Za-z0-9_])/i },
    { label: 'Kotlin', pattern: /(?<![A-Za-z0-9_])Kotlin(?![A-Za-z0-9_])/i },
    { label: 'Scala', pattern: /(?<![A-Za-z0-9_])Scala(?![A-Za-z0-9_])/i },
    { label: 'C++', pattern: /(?<![A-Za-z0-9_])C\+\+(?![A-Za-z0-9_])/i },
    { label: 'C#', pattern: /(?<![A-Za-z0-9_])C#(?![A-Za-z0-9_])/i },
    { label: '.NET', pattern: /(?<![A-Za-z0-9_])\.NET(?![A-Za-z0-9_])/i },
    { label: 'Ruby', pattern: /(?<![A-Za-z0-9_])Ruby(?![A-Za-z0-9_])/i },
    { label: 'PHP', pattern: /(?<![A-Za-z0-9_])PHP(?![A-Za-z0-9_])/i },
    { label: 'Swift', pattern: /(?<![A-Za-z0-9_])Swift(?![A-Za-z0-9_])/ },
    { label: 'Elixir', pattern: /(?<![A-Za-z0-9_])Elixir(?![A-Za-z0-9_])/i },
    { label: 'SQL', pattern: /(?<![A-Za-z0-9_])SQL(?![A-Za-z0-9_])/i },

    // Frontend & API
    { label: 'React', pattern: /(?<![A-Za-z0-9_])React(?:\.js|JS)?(?![A-Za-z0-9_])/i },
    { label: 'Next.js', pattern: /(?<![A-Za-z0-9_])Next\.?js(?![A-Za-z0-9_])/i },
    { label: 'Vue', pattern: /(?<![A-Za-z0-9_])Vue(?:\.js|JS)?(?![A-Za-z0-9_])/i },
    { label: 'Angular', pattern: /(?<![A-Za-z0-9_])Angular(?![A-Za-z0-9_])/i },
    { label: 'Svelte', pattern: /(?<![A-Za-z0-9_])Svelte(?![A-Za-z0-9_])/i },
    { label: 'React Native', pattern: /(?<![A-Za-z0-9_])React Native(?![A-Za-z0-9_])/i },
    { label: 'GraphQL', pattern: /(?<![A-Za-z0-9_])GraphQL(?![A-Za-z0-9_])/i },
    { label: 'Tailwind CSS', pattern: /(?<![A-Za-z0-9_])Tailwind(?:\s*CSS)?(?![A-Za-z0-9_])/i },

    // Backend & Frameworks
    { label: 'Node.js', pattern: /(?<![A-Za-z0-9_])Node\.?js(?![A-Za-z0-9_])/i },
    { label: 'FastAPI', pattern: /(?<![A-Za-z0-9_])FastAPI(?![A-Za-z0-9_])/i },
    { label: 'Django', pattern: /(?<![A-Za-z0-9_])Django(?![A-Za-z0-9_])/i },
    { label: 'Ruby on Rails', pattern: /(?<![A-Za-z0-9_])(?:Ruby on Rails|Rails)(?![A-Za-z0-9_])/i },
    { label: 'Spring Boot', pattern: /(?<![A-Za-z0-9_])Spring Boot(?![A-Za-z0-9_])/i },
    { label: 'gRPC', pattern: /(?<![A-Za-z0-9_])gRPC(?![A-Za-z0-9_])/i },

    // Cloud & Infrastructure
    { label: 'AWS', pattern: /(?<![A-Za-z0-9_])AWS(?![A-Za-z0-9_])/i },
    { label: 'GCP', pattern: /(?<![A-Za-z0-9_])(?:GCP|Google Cloud)(?![A-Za-z0-9_])/i },
    { label: 'Azure', pattern: /(?<![A-Za-z0-9_])Azure(?![A-Za-z0-9_])/i },
    { label: 'Kubernetes', pattern: /(?<![A-Za-z0-9_])(?:Kubernetes|K8s)(?![A-Za-z0-9_])/i },
    { label: 'Docker', pattern: /(?<![A-Za-z0-9_])Docker(?![A-Za-z0-9_])/i },
    { label: 'Terraform', pattern: /(?<![A-Za-z0-9_])Terraform(?![A-Za-z0-9_])/i },
    { label: 'Pulumi', pattern: /(?<![A-Za-z0-9_])Pulumi(?![A-Za-z0-9_])/i },
    { label: 'Helm', pattern: /(?<![A-Za-z0-9_])Helm(?![A-Za-z0-9_])/i },
    { label: 'ArgoCD', pattern: /(?<![A-Za-z0-9_])Argo\s?CD(?![A-Za-z0-9_])/i },
    { label: 'Linux', pattern: /(?<![A-Za-z0-9_])Linux(?![A-Za-z0-9_])/i },
    { label: 'Cloudflare', pattern: /(?<![A-Za-z0-9_])Cloudflare(?![A-Za-z0-9_])/i },
    { label: 'Datadog', pattern: /(?<![A-Za-z0-9_])Datadog(?![A-Za-z0-9_])/i },
    { label: 'Prometheus', pattern: /(?<![A-Za-z0-9_])Prometheus(?![A-Za-z0-9_])/i },
    { label: 'Grafana', pattern: /(?<![A-Za-z0-9_])Grafana(?![A-Za-z0-9_])/i },
    { label: 'OpenTelemetry', pattern: /(?<![A-Za-z0-9_])OpenTelemetry(?![A-Za-z0-9_])/i },

    // Data, Streaming & Databases
    { label: 'Snowflake', pattern: /(?<![A-Za-z0-9_])Snowflake(?![A-Za-z0-9_])/i },
    { label: 'Databricks', pattern: /(?<![A-Za-z0-9_])Databricks(?![A-Za-z0-9_])/i },
    { label: 'BigQuery', pattern: /(?<![A-Za-z0-9_])BigQuery(?![A-Za-z0-9_])/i },
    { label: 'Redshift', pattern: /(?<![A-Za-z0-9_])Redshift(?![A-Za-z0-9_])/i },
    { label: 'dbt', pattern: /(?<![A-Za-z0-9_])dbt(?![A-Za-z0-9_])/i },
    { label: 'Airflow', pattern: /(?<![A-Za-z0-9_])Airflow(?![A-Za-z0-9_])/i },
    { label: 'Spark', pattern: /(?<![A-Za-z0-9_])(?:Apache\s+Spark|PySpark|Spark)(?![A-Za-z0-9_])/ },
    { label: 'Kafka', pattern: /(?<![A-Za-z0-9_])Kafka(?![A-Za-z0-9_])/i },
    { label: 'Flink', pattern: /(?<![A-Za-z0-9_])Flink(?![A-Za-z0-9_])/i },
    { label: 'Postgres', pattern: /(?<![A-Za-z0-9_])(?:PostgreSQL|Postgres)(?![A-Za-z0-9_])/i },
    { label: 'MySQL', pattern: /(?<![A-Za-z0-9_])MySQL(?![A-Za-z0-9_])/i },
    { label: 'MongoDB', pattern: /(?<![A-Za-z0-9_])MongoDB(?![A-Za-z0-9_])/i },
    { label: 'Redis', pattern: /(?<![A-Za-z0-9_])Redis(?![A-Za-z0-9_])/i },
    { label: 'Elasticsearch', pattern: /(?<![A-Za-z0-9_])Elasticsearch(?![A-Za-z0-9_])/i },
    { label: 'ClickHouse', pattern: /(?<![A-Za-z0-9_])ClickHouse(?![A-Za-z0-9_])/i },
    { label: 'DynamoDB', pattern: /(?<![A-Za-z0-9_])DynamoDB(?![A-Za-z0-9_])/i },

    // AI & ML
    { label: 'PyTorch', pattern: /(?<![A-Za-z0-9_])PyTorch(?![A-Za-z0-9_])/i },
    { label: 'TensorFlow', pattern: /(?<![A-Za-z0-9_])TensorFlow(?![A-Za-z0-9_])/i },
    { label: 'CUDA', pattern: /(?<![A-Za-z0-9_])CUDA(?![A-Za-z0-9_])/i },
    { label: 'JAX', pattern: /(?<![A-Za-z0-9_])JAX(?![A-Za-z0-9_])/ },
    { label: 'LLM', pattern: /(?<![A-Za-z0-9_])LLMs?(?![A-Za-z0-9_])/i },
    { label: 'RAG', pattern: /(?<![A-Za-z0-9_])RAG(?![A-Za-z0-9_])/ },
    { label: 'LangChain', pattern: /(?<![A-Za-z0-9_])LangChain(?![A-Za-z0-9_])/i },
    { label: 'Hugging Face', pattern: /(?<![A-Za-z0-9_])Hugging\s?Face(?![A-Za-z0-9_])/i },
    { label: 'Ray', pattern: /(?<![A-Za-z0-9_])Ray(?![A-Za-z0-9_])/ },

    // Enterprise & GTM
    { label: 'Salesforce', pattern: /(?<![A-Za-z0-9_])Salesforce(?![A-Za-z0-9_])/i },
    { label: 'HubSpot', pattern: /(?<![A-Za-z0-9_])HubSpot(?![A-Za-z0-9_])/i },
    { label: 'Stripe', pattern: /(?<![A-Za-z0-9_])Stripe(?![A-Za-z0-9_])/i },
    { label: 'Okta', pattern: /(?<![A-Za-z0-9_])Okta(?![A-Za-z0-9_])/i },
    { label: 'SOC 2', pattern: /(?<![A-Za-z0-9_])SOC\s?2(?![A-Za-z0-9_])/i },
];

export function extractTechStackSignals(text: string): string[] {
    if (!text) return [];
    const signals: string[] = [];
    for (const rule of TECH_STACK_RULES) {
        if (rule.pattern.test(text)) {
            signals.push(rule.label);
        }
    }
    return signals;
}

const SYMBOL_TO_CURRENCY: Record<string, string> = {
    $: 'USD',
    '€': 'EUR',
    '£': 'GBP',
};

function parseAmount(numStr: string, hasK: boolean): number | null {
    const cleaned = numStr.replace(/,/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) return null;
    return hasK ? Math.round(parsed * 1000) : parsed;
}

function normalizeInterval(raw?: string): string | null {
    if (!raw) return null;
    const lower = raw.toLowerCase();
    if (lower.includes('hour') || lower === 'hr') return 'hour';
    if (lower.includes('month') || lower === 'mo') return 'month';
    if (lower.includes('week') || lower === 'wk') return 'week';
    if (lower.includes('year') || lower.includes('annual') || lower === 'yr') return 'year';
    return lower;
}

const SALARY_RANGE_REGEX =
    /(?<prefix>(?:US|CA|AU|SG)?[$€£]|(?:USD|EUR|GBP|CAD|AUD)\s*)\s*(?<min>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?<minK>[kK])?\s*(?:[-–—]|to)\s*(?:(?<prefix2>(?:US|CA|AU|SG)?[$€£]|(?:USD|EUR|GBP|CAD|AUD)\s*)\s*)?(?<max>\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?<maxK>[kK])?(?:\s*(?:\/|per)\s*(?<interval>year|yr|annually|annual|month|mo|week|wk|hour|hr))?/i;

const SINGLE_SALARY_REGEX =
    /(?<prefix>(?:US|CA|AU|SG)?[$€£]|(?:USD|EUR|GBP|CAD|AUD)\s*)\s*(?<val>\d{2,3}(?:,\d{3})+|\d{2,3}(?:\.\d+)?[kK])(?:\s*(?:\/|per)\s*(?<interval>year|yr|annually|annual|month|mo|week|wk|hour|hr))?/i;

function resolveCurrency(prefix?: string): string | null {
    if (!prefix) return null;
    const trimmed = prefix.trim().toUpperCase();
    if (trimmed.startsWith('US$')) return 'USD';
    if (trimmed.startsWith('CA$')) return 'CAD';
    if (trimmed.startsWith('AU$')) return 'AUD';
    if (trimmed.startsWith('SG$')) return 'SGD';
    if (['USD', 'EUR', 'GBP', 'CAD', 'AUD'].includes(trimmed)) return trimmed;
    return SYMBOL_TO_CURRENCY[trimmed] ?? null;
}

export function extractCompensationFromText(text: string): Compensation {
    const empty: Compensation = {
        min: null,
        max: null,
        currency: null,
        interval: null,
        rawText: null,
    };
    if (!text) return empty;

    const rangeMatch = SALARY_RANGE_REGEX.exec(text);
    if (rangeMatch?.groups) {
        const minK = Boolean(rangeMatch.groups.minK || rangeMatch.groups.maxK);
        const maxK = Boolean(rangeMatch.groups.maxK);
        const min = parseAmount(rangeMatch.groups.min, minK);
        const max = parseAmount(rangeMatch.groups.max, maxK);
        // Filter out implausible tiny numbers (e.g. "$10 - $20" unless hourly)
        const interval = normalizeInterval(rangeMatch.groups.interval);
        if (min !== null && max !== null && max >= min && (max >= 1000 || interval === 'hour')) {
            return {
                min,
                max,
                currency: resolveCurrency(rangeMatch.groups.prefix),
                interval: interval ?? (min >= 20000 ? 'year' : null),
                rawText: rangeMatch[0].trim(),
            };
        }
    }

    const singleMatch = SINGLE_SALARY_REGEX.exec(text);
    if (singleMatch?.groups) {
        const rawVal = singleMatch.groups.val;
        const hasK = /[kK]$/.test(rawVal);
        const numPart = rawVal.replace(/[kK]$/, '');
        const val = parseAmount(numPart, hasK);
        const interval = normalizeInterval(singleMatch.groups.interval);
        if (val !== null && (val >= 1000 || interval === 'hour')) {
            return {
                min: val,
                max: val,
                currency: resolveCurrency(singleMatch.groups.prefix),
                interval: interval ?? (val >= 20000 ? 'year' : null),
                rawText: singleMatch[0].trim(),
            };
        }
    }

    return empty;
}

export function htmlToPlainText(input: string | null | undefined, maxChars = 4000): string {
    if (!input) return '';
    // Greenhouse often returns HTML-entity-encoded HTML (e.g. &lt;p&gt;...&lt;/p&gt;)
    let html = input;
    if (html.includes('&lt;') && html.includes('&gt;')) {
        const decoded = cheerio.load(html).text();
        if (decoded.includes('<') && decoded.includes('>')) {
            html = decoded;
        }
    }

    const $ = cheerio.load(html);
    $('script, style').remove();
    // Insert spaces around block elements so words don't concatenate
    $('p, li, br, div, h1, h2, h3, h4, h5, h6').each((_, el) => {
        $(el).append(' ');
    });
    const text = $.text().replace(/\s+/g, ' ').trim();
    if (text.length <= maxChars) return text;
    return `${text.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}

export function inferWorkplaceType(
    explicit?: string | null,
    isRemoteFlag?: boolean | null,
    locationText?: string | null,
): WorkplaceType {
    if (isRemoteFlag === true) return 'remote';
    const combined = `${explicit ?? ''} ${locationText ?? ''}`.toLowerCase();
    if (/\bhybrid\b/.test(combined)) return 'hybrid';
    if (/\bremote\b|\btelecommute\b|\bwork from home\b|\bwfh\b/.test(combined)) return 'remote';
    if (/\bonsite\b|\bon-site\b|\bin-office\b|\bin person\b/.test(combined)) return 'onsite';
    return 'unknown';
}

export function toIsoDateOrNull(value: string | number | null | undefined): string | null {
    if (value === null || value === undefined || value === '') return null;
    const date = typeof value === 'number' ? new Date(value) : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
