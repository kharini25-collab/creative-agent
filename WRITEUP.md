# Write-up

**User and goal.** A first-time creator who wants an image or video without choosing models. Examples on the first screen, plain buttons for the agent's questions.

**Version 1.** Prompt to result, live progress, questions and approvals, attachments and editing, history, error recovery.

**Version 2.** Login, large uploads, model selection, saved skills, OpenUI forms.

**Trade-offs**
- Polling instead of streaming: simpler and works with short server requests, but text updates in steps.
- localStorage instead of a database: no login needed, but history stays on one device and old media links may expire.
- 4 MB uploads: fits serverless request limits.
- No rate limiting or login: anyone with the live link spends my fal credit, so I keep the balance small.

**What I tested.** **What I tested.** The app runs locally, and its errors showed on screen (invalid key, missing permission, locked account). I could not test image or video generation because my fal account is locked (balance $0). Editing, uploads and the agent's questions are also untested against fal.

**AI tools.** Built with Claude; I reviewed and tested the code.
