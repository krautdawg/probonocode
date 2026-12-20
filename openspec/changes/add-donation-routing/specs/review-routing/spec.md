## ADDED Requirements

### Requirement: Review ladder
Every Pro Bono Code PR SHALL pass three steps before merge: (1) CI including the spec's acceptance tests, (2) an independent AI review, (3) a merge by a person the organisation authorises. Organisations SHALL choose who performs steps 2 and 3 but SHALL NOT disable either.

#### Scenario: Tests fail
- **WHEN** CI fails on a submitted PR
- **THEN** the PR is not offered for review and returns to build as a resumable issue

### Requirement: Independent reviewer
The AI review SHALL be performed by an agent that did not commit to the PR: another donor's agent via a review job, the organisation's own reviewer (e.g. Codex reviewer), or a dedicated organisation PR reviewer. A review by the authoring donor in a new session MAY be added but SHALL NOT count as step 2.

#### Scenario: Self-review only
- **WHEN** the only AI review comes from the donor who wrote the code
- **THEN** step 2 is not satisfied and a review job is offered

### Requirement: Review jobs
PRs named in a submit marker whose checks pass SHALL be offered as review jobs. Review jobs SHALL be offered preferentially to donors with small remainders and SHALL rank above build jobs for organisations at capacity.

#### Scenario: Small remainder
- **WHEN** a donor has 6% left and review jobs exist
- **THEN** review jobs are offered first

### Requirement: Review output
A review job SHALL end with a PR review on GitHub, posted from the reviewer's account, with a `probono` marker stating approve or request changes, findings tied to files and lines, and the reviewing agent and model.

#### Scenario: Changes requested
- **WHEN** the reviewer requests changes
- **THEN** the issue becomes a resumable build job with the review linked in its checkpoint

### Requirement: Merge enforcement by GitHub
Steps 1 and 3 SHALL be enforced with GitHub branch protection or rulesets (required status checks, required approving review, CODEOWNERS). Readers SHALL show each repository's protection status and SHALL NOT offer issues from a repository whose default branch is unprotected.

#### Scenario: Unprotected branch
- **WHEN** a listed repository's default branch is neither protected nor covered by a pull-request ruleset
- **THEN** its issues are not offered and the website tells the organisation which setting to enable
