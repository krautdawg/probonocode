## ADDED Requirements

### Requirement: Local matching
Matching SHALL run inside the donor's local MCP server from the remaining budget (percentage of the weekly cycle), time until reset, the available model, the donor's causes and the job types the donor accepts. The plugin SHALL send nothing to Pro Bono Code; it only reads the public registry and calls GitHub with the donor's own token. It SHALL NOT scan or send local repositories or files.

#### Scenario: Offer request contents
- **WHEN** the donor asks for offers
- **THEN** the only network calls are a read of the registry and GitHub API calls for the listed repositories

### Requirement: Three offers
The matcher SHALL return at most three offers, each with organisation, issue title, job type, size label (S, M, L) and an estimated share of the weekly budget.

#### Scenario: Offers returned
- **WHEN** a matching request arrives and at least three eligible issues exist
- **THEN** the matcher returns the three best ranked offers

#### Scenario: Nothing eligible
- **WHEN** no issue fits the budget, model or causes
- **THEN** the matcher says so and the plugin does not prompt again in this cycle unless the donor asks

### Requirement: Eligibility
An issue SHALL be eligible only if it is open, labelled for the exchange, not under an active lease, fits the remaining budget and time to reset (or is resumable), requires no stronger model than the donor has, and its organisation is below its review capacity limit. Private repository issues SHALL be eligible only for donors GitHub lets read the repository, which is how an organisation approves donors.

#### Scenario: Model too weak
- **WHEN** an issue's spec requires a frontier model and the donor offers a small model
- **THEN** the issue is excluded

#### Scenario: Private issue, unapproved donor
- **WHEN** the issue is in a private repository the donor's token cannot read
- **THEN** the issue is excluded

### Requirement: Backpressure
Each organisation SHALL declare a maximum number of open Pro Bono Code PRs (head branch `pbc/…`). The matcher SHALL stop offering build jobs for that organisation while the number of open exchange PRs is at or above the limit. Review jobs for that organisation SHALL stay eligible.

#### Scenario: Organisation at capacity
- **WHEN** an organisation's limit is 5 and 5 Pro Bono Code PRs are open
- **THEN** none of its build issues are offered, and reviews of its open PRs are offered first

### Requirement: Ranking
Eligible jobs SHALL be ranked in this order of weight: fit to budget and time, organisation review headroom, resumable work already in progress, issue age and urgency label, match with the donor's causes.

#### Scenario: Resumable work preferred
- **WHEN** two issues fit equally and one has a checkpoint from an earlier donor
- **THEN** the issue with the checkpoint ranks higher
