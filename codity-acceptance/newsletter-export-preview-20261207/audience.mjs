const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const ALLOWED_STATES = new Set(['subscribed', 'unsubscribed', 'pending']);

function normalizeMember(member) {
    const email = member.email.trim().toLowerCase();

    return {
        id: member.id,
        newsletterId: member.newsletterId,
        email,
        displayName: member.displayName.trim(),
        state: member.state,
        joinedAt: member.joinedAt,
        tags: Array.from(new Set(member.tags.map(tag => tag.toLowerCase()))).sort()
    };
}

function makeRow(member) {
    return {
        memberId: member.id,
        address: member.email,
        name: member.displayName,
        subscribedOn: member.joinedAt.slice(0, 10),
        segments: member.tags
    };
}

function compareMembers(first, second) {
    const byDate = second.joinedAt.localeCompare(first.joinedAt);
    return byDate || first.id.localeCompare(second.id);
}

export function buildAudiencePreview(members, newsletterId, options = {}) {
    const state = options.state ?? 'subscribed';
    const offset = options.offset ?? 0;
    const pageSize = Math.min(options.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);

    if (!ALLOWED_STATES.has(state)) {
        throw new RangeError('Unknown member state');
    }

    const audience = members
        .filter(member => member.newsletterId === newsletterId && member.state === state)
        .map(normalizeMember)
        .sort(compareMembers);

    const distinct = new Map();
    for (const member of audience) {
        distinct.set(member.email, member);
    }

    const selected = [...distinct.values()];
    const rows = selected.slice(offset, offset + pageSize).map(makeRow);
    const nextOffset = offset + pageSize <= selected.length ? offset + pageSize : null;

    return {
        newsletterId,
        state,
        totalMembers: selected.length,
        offset,
        nextOffset,
        rows
    };
}

export function summarizeSegments(rows) {
    const totals = new Map();

    for (const row of rows) {
        for (const segment of row.segments) {
            totals.set(segment, (totals.get(segment) ?? 0) + 1);
        }
    }

    return [...totals]
        .map(([name, members]) => ({name, members}))
        .sort((first, second) => second.members - first.members || first.name.localeCompare(second.name));
}
