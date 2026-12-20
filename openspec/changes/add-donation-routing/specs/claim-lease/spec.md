## ADDED Requirements

### Requirement: Claim creates a lease
Claiming an offer SHALL post a lease comment on the issue from the donor's own GitHub account. The lease SHALL expire 2 hours after its last heartbeat and never later than the donor's quota reset time.

#### Scenario: Successful claim
- **WHEN** the donor confirms an offer
- **THEN** the plugin posts a lease comment with a readable line and a `probono` marker holding the expiry and reset time, and records the issue as the active project for this cycle

#### Scenario: Concurrent claim
- **WHEN** two donors post lease comments on the same issue while neither lease has expired
- **THEN** the lease with the lower comment id wins, the other donor's plugin deletes its own comment and reports the issue as taken

### Requirement: GitHub is the record
Every lease state change (claimed, heartbeat, checkpointed, submitted, released) SHALL exist only as a GitHub comment or pull request. Expiry SHALL be computed from the marker by every reader. No other store SHALL be needed to reconstruct the state.

#### Scenario: Any reader computes the same state
- **WHEN** the website build and a donor's MCP server read the same issue
- **THEN** both report the same lease holder and expiry

### Requirement: Heartbeat and expiry
The donor's agent SHALL send a heartbeat at least every 30 minutes while working; a heartbeat edits the lease comment's expiry. A lease without a heartbeat for 2 hours, or past the donor's reset, SHALL count as expired.

#### Scenario: Donor runs out of quota
- **WHEN** the donor's session stops and no heartbeat arrives for 2 hours
- **THEN** readers treat the lease as expired and the issue becomes eligible again with its latest checkpoint

### Requirement: Explicit release
The donor or agent SHALL be able to release a lease at any time. A release after code was pushed SHALL include a complete checkpoint.

#### Scenario: Release with pushed work
- **WHEN** the agent releases and names a branch but gives no checkpoint fields
- **THEN** the plugin refuses and names the missing fields
