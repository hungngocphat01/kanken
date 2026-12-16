# Development order

[Product](README.md) · [Run locally](../README.md) · [Frontend status](app.md)

1. Rebuild the supplied data and review [rankings](../kakencore/rankings.md).
2. Check [session traces](../kakencore/sessions.md) against [selection rules](selection.md). Confirm prompts, cutoffs and band placements with the owner before freezing parameters.
3. **Current priority** per owner request. Prototype onboarding and handwriting in SvelteKit against the real local retrieval logic. Test with the two learners.
4. Before production, design and benchmark PostgreSQL indexes and updates on the NAS. Verify [account isolation, offline replay and conflict handling](architecture.md) before trusting synchronized progress. Then connect the UI to validated manual accounts and the backend.
