import {makePreviewBundle} from './artifacts.mjs';
import {buildAudiencePreview, summarizeSegments} from './audience.mjs';
import {PreviewRetryQueue} from './retry-queue.mjs';

const PREVIEW_CACHE_TTL_MS = 2 * 60 * 1000;

export class NewsletterExportPreview {
    #audience;
    #cache = new Map();
    #queue = new PreviewRetryQueue();

    constructor(sampleAudience) {
        this.#audience = sampleAudience.map(member => ({
            ...member,
            tags: [...member.tags]
        }));
    }

    getPreview(newsletterId, options, nowMs) {
        const cacheKey = JSON.stringify([newsletterId, options.offset ?? 0, options.pageSize ?? 25]);
        const cached = this.#cache.get(cacheKey);

        if (cached && cached.expiresAt > nowMs) {
            return structuredClone(cached.bundle);
        }

        const page = buildAudiencePreview(this.#audience, newsletterId, options);
        const segments = summarizeSegments(page.rows);
        const bundle = makePreviewBundle(page, segments, nowMs);

        this.#cache.set(cacheKey, {
            expiresAt: nowMs + PREVIEW_CACHE_TTL_MS,
            bundle
        });

        return structuredClone(bundle);
    }

    queuePreview(jobId, newsletterId, options, nowMs) {
        return this.#queue.enqueue(jobId, newsletterId, options, nowMs);
    }

    processPending(nowMs, limit = 8) {
        const completed = [];

        for (const job of this.#queue.nextBatch(nowMs, limit)) {
            try {
                const preview = this.getPreview(job.newsletterId, job.options, nowMs);
                this.#queue.recordSuccess(job.jobId);
                completed.push({jobId: job.jobId, preview});
            } catch (error) {
                this.#queue.recordFailure(job.jobId, error.message, nowMs);
            }
        }

        return {completed, totals: this.#queue.totals()};
    }
}
