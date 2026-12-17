---
description: Build the next task from TASKS.md safely
---
1. Read AGENTS.md, STATUS.md and the next task in TASKS.md.
2. Query the graph for the files involved: `graphify query "<what you will change>"`.
3. Write a short plan and wait for approval if it touches the database, auth or deployment.
4. Implement in small steps, matching DESIGN.md.
5. Test on a phone-sized and a desktop-sized window, with no console errors.
6. Update STATUS.md and propose a commit message.
