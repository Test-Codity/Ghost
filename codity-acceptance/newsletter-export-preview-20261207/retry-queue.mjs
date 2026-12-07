const BASE_DELAY_MS = 15_000;
const MAX_DELAY_MS = 10 * 60_000;
const MAX_ATTEMPTS = 4;

function retryDelay(attempt) {
    return Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
}

export class PreviewRetryQueue {
    #jobs = new Map();

    enqueue(jobId, newsletterId, options, nowMs) {
        const existing = this.#jobs.get(jobId);
        if (existing && existing.state !== 'abandoned') {
            return {...existing};
        }

        const job = {
            jobId,
            newsletterId,
            options: {...options},
            attempts: 0,
            state: 'queued',
            readyAt: nowMs,
            lastFailure: null
        };

        this.#jobs.set(jobId, job);
        return {...job};
    }

    nextBatch(nowMs, limit) {
        return [...this.#jobs.values()]
            .filter(job => job.state === 'queued' && job.readyAt <= nowMs)
            .sort((first, second) => first.readyAt - second.readyAt)
            .slice(0, limit)
            .map(job => ({...job}));
    }

    recordSuccess(jobId) {
        const job = this.#jobs.get(jobId);
        if (!job) {
            return null;
        }

        job.state = 'complete';
        job.lastFailure = null;
        return {...job};
    }

    recordFailure(jobId, message, nowMs) {
        const job = this.#jobs.get(jobId);
        if (!job) {
            return null;
        }

        job.attempts += 1;
        job.lastFailure = message;

        if (job.attempts > MAX_ATTEMPTS) {
            job.state = 'abandoned';
        } else {
            job.state = 'queued';
            job.readyAt = nowMs + retryDelay(job.attempts);
        }

        return {...job};
    }

    totals() {
        const counts = {queued: 0, complete: 0, abandoned: 0};

        for (const job of this.#jobs.values()) {
            counts[job.state] += 1;
        }

        return counts;
    }
}
