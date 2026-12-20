## ADDED Requirements

### Requirement: Draft PR from the first push
An agent working on a build job SHALL open a draft PR at its first push, linked to the issue and marked with the exchange's AI disclosure.

#### Scenario: First push
- **WHEN** the agent pushes its first commit for an issue
- **THEN** a draft PR exists that references the issue and carries the disclosure

### Requirement: Structured checkpoint
An agent SHALL post a checkpoint comment on the issue before its lease ends, when it stops, and at least once per completed acceptance criterion. A checkpoint SHALL contain: what is done, what is next, acceptance tests passing (n of m), open questions, branch and commit SHA, agent and model, and an estimated token count. The server SHALL reject a checkpoint missing any field.

#### Scenario: Valid checkpoint
- **WHEN** the agent submits a checkpoint with all fields
- **THEN** the plugin posts it as an issue comment with a readable summary and a `probono` marker

#### Scenario: Incomplete checkpoint
- **WHEN** the checkpoint has no "next" field
- **THEN** the plugin rejects it and names the missing field

### Requirement: Resume by another donor
A new donor's agent claiming a resumable issue SHALL start from the latest checkpoint's fork, branch and commit, read all earlier checkpoints, continue on a branch in its own fork and open a draft PR that names the PR it supersedes. Each donor's commits SHALL stay attributed to that donor.

#### Scenario: Handoff between donors
- **WHEN** donor B claims an issue that donor A checkpointed at 3 of 5 tests passing
- **THEN** B's agent fetches A's branch, continues from that commit in B's fork, and its first checkpoint reports from 3 of 5 onward

### Requirement: Branch reachable by successors
Work SHALL live on a public branch named `pbc/<issue>-<slug>` that later donors can fetch: in the donor's fork for public repositories, or in the repository itself for private repositories the donor can write to.

#### Scenario: Public repository
- **WHEN** a donor without write access works on an issue in a public repository
- **THEN** the work is pushed to the donor's fork and the checkpoint names that fork and branch

### Requirement: Stall detection
An issue whose last three checkpoints show no increase in passing acceptance tests SHALL be marked stalled, removed from offers and flagged to the organisation.

#### Scenario: No progress
- **WHEN** three consecutive checkpoints report 2 of 5 tests passing
- **THEN** readers mark the issue stalled, offers exclude it and the website shows it as stalled to the organisation
