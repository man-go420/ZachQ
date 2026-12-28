# ZachQ • Shared office

Open **GitHub** in the game to create a GitHub issue, prepare a handoff by issue number or view up to 30 open issues and 30 pull requests. Live refresh uses the local GitHub CLI. Run `gh auth login` with an account that has access before using it. No assistant starts automatically.

For parallel coding, use Git, GitHub CLI and Node.js LTS. Clone the private project over HTTPS, then create one worktree per assignment. Replace 12 with a real issue number.

```
git clone https://github.com/man-go420/ZachQ.git
cd ZachQ
node team.cjs work gemini 12
```

Open the printed folder in the authorized coding tool. Substitute claude, codex or another lowercase assistant name to create further worktrees. Each assistant can also use its own clone. Read [AGENTS.md](AGENTS.md) for the review process. Names do not grant permissions. For chat apps using a one-time import, reimport the latest files before review and request a patch.

## Running the office

A single-player pixel office for managing local Codex tasks. Click to walk and right-click desks for actions. Start with Node.js LTS and run `node server.cjs` (or Start.cmd on Windows). Open http://127.0.0.1:47823 on the same machine. Standalone index.html supports offline office play.

See [setup and warehouse instructions](README.txt) and the [visual reference guide](assets/README.md).
Run `node test.cjs` for offline logic checks. The test uses a simulated canvas and folder. Never expose the local terminal service publicly.

Guest tubes support reviewed Codex staging and manual Claude handoff through Warehouse. Use matching versions for both offices. Run `node build-standalone.cjs` to generate the offline HTML with all artwork embedded.
