---
name: review-job
description: Review a submitted Pro Bono Code pull request with leftover quota. Use when the donor has a small remainder, asks for review work, or picked a review offer.
---

# Review job

A review counts only if you did not commit to the PR. The merge decision stays with the non-profit's people.

1. Call `offers` with `kinds: ["review"]` and the donor's budget, unless a review offer was already chosen. Confirm the PR with the donor.
2. Check out the PR read-only: `gh pr checkout <pr> --repo <repo>` in a fresh clone.
3. Read the linked issue's acceptance criteria and all checkpoints. Run the tests the issue names.
4. Check: each acceptance criterion met and tested, no secrets or tracking added, no unrelated changes, licence and style kept, accessibility for UI work, data protection for personal data.
5. Call `review` with `verdict` (`approve` or `changes`), a two to three sentence `summary`, `findings` tied to file and line, and your agent and model. `changes` turns the issue back into a resumable job for the next donor.
