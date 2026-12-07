# Newsletter export preview

This standalone review fixture models an editorial export preview using fictional
newsletters and members. It is outside the Ghost workspace, uses synthetic sample
data, and has no routes, deployment configuration, or production integration.

The pipeline selects subscribed members, prepares a paginated preview, and tracks
retry state in memory. The artifacts module models export receipts for the preview.
The sibling Python dependency declaration is an input for the dependency scanner.

Keep this fixture on the review branch. Do not merge or install its dependencies.
