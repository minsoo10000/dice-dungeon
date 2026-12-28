# Storage integrity regression boundary

Incomplete v3 checkpoints are not resumed or removed. A stage needs an existing fight index,
its original unsigned RNG state, and the power snapshot consumed by combat. Missing values
are not guessed from the seed. Legitimate phase and historical replay fixtures remain tested.

Export uses the same per-slot character and total UTF-8 byte limits as import/file selection.
An oversized/unreadable export is visibly refused without replacing records or a prior file.
Automatic profile/checkpoint failures stay visible until that lane actually writes successfully.

The existing twin-card overkill and crystal-spike calculation is deliberately unchanged.
DD1/DD2/DD3 replay scores include those strikes; changing it without a versioned gameplay
migration would invalidate shared runs. This round pins the old behavior rather than claiming
that a gameplay redesign has been completed. No new replay/rules version is introduced.
