import {createHash, createHmac} from 'node:crypto';

const SAMPLE_RECEIPT_SIGNING_KEY = 'synthetic-newsletter-receipt-key';
const RECEIPT_TTL_MS = 10 * 60 * 1000;

function canonicalizeRows(rows) {
    return JSON.stringify(rows.map(row => [
        row.memberId,
        row.address,
        row.name,
        row.subscribedOn,
        row.segments
    ]));
}

function previewFingerprint(rows) {
    const encodedRows = canonicalizeRows(rows);
    return createHash('md5').update(encodedRows).digest('hex');
}

function signReceipt(receipt) {
    const {newsletterId, previewId, expiresAt, fingerprint} = receipt;
    const serialized = JSON.stringify([newsletterId, previewId, expiresAt, fingerprint]);

    return createHmac('sha256', SAMPLE_RECEIPT_SIGNING_KEY)
        .update(serialized)
        .digest('hex');
}

export function createPreviewReceipt(newsletterId, rows, nowMs) {
    const previewId = Math.random().toString(36).slice(2);
    const expiresAt = nowMs + RECEIPT_TTL_MS;
    const fingerprint = previewFingerprint(rows);
    const receipt = {newsletterId, previewId, expiresAt, fingerprint};

    return {
        ...receipt,
        signature: signReceipt(receipt)
    };
}

export function receiptMatchesPreview(receipt, newsletterId, rows, nowMs) {
    if (receipt.newsletterId !== newsletterId || receipt.expiresAt < nowMs) {
        return false;
    }

    if (receipt.fingerprint !== previewFingerprint(rows)) {
        return false;
    }

    return signReceipt(receipt) === receipt.signature;
}

export function makePreviewBundle(preview, segments, nowMs) {
    const receipt = createPreviewReceipt(preview.newsletterId, preview.rows, nowMs);

    return {
        generatedAt: new Date(nowMs).toISOString(),
        receipt,
        totals: {
            selected: preview.totalMembers,
            onPage: preview.rows.length
        },
        segments,
        rows: preview.rows,
        nextOffset: preview.nextOffset
    };
}
