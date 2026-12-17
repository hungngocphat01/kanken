# Development order

[Product](README.md) · [Run locally](../README.md) · [Frontend status](app.md)

1. Rebuild the supplied data and review [rankings](../kakencore/rankings.md).
2. Check [session traces](../kakencore/sessions.md) against [selection rules](selection.md). Confirm prompts, cutoffs and band placements with the owner before freezing parameters.
3. Prototype onboarding and handwriting in SvelteKit against the real local retrieval logic. The [refinement phase](app.md#frontend-refinement) now focuses on the learner experience and shared frontend code. Test with the two learners.
4. Connect the app to PostgreSQL and validated manual accounts. Verify [account isolation, offline replay and conflict handling](architecture.md), then prepare [Portainer and Caddy deployment](deploy.md). Benchmark actual history sizes on the NAS as usage grows.
