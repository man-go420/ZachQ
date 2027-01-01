# ZachQ • Shared office

Zach owns decisions and merges. [Claude manages the project](CLAUDE.md), Codex handles engineering and tests, and [Gemini develops and reviews changes](GEMINI.md). See [AGENTS.md](AGENTS.md) for the shared working agreement.

## First launch on Windows

Install Git, Node.js LTS and GitHub CLI. In PowerShell, sign in to the GitHub account with access to this private repository and clone it once.

```powershell
gh auth login
gh auth setup-git
git clone https://github.com/man-go420/ZachQ.git
cd ZachQ
node test.cjs
.\Start.cmd
```

`Start.cmd` first brings in whatever was merged into main, lists what is new and opens the office. To update later, close the office window and open `Start.cmd` again. It leaves the folder alone if you changed files by hand, are on another branch or are offline, says so, and opens the version you have. If you start the office with `node server.cjs`, run `git pull --ff-only` yourself first. Only one copy of the server should run. Keep your original saves. The live Git workflow needs a clone with history. Downloaded ZIPs support testing and preview.

## Delegate from the game

1. Select **GitHub** or open a character's **GitHub assignments**. Claude is the default project manager. Use **Refresh board** to see up to 30 open issues and 30 pull requests. Select **Thread** to read a brief and up to 12 recent comments.
2. For new work, choose an assistant, expand **New assignment** and enter the goal and acceptance checks. Review the confirmation before creating a real GitHub issue under the signed-in account. A bracketed name is a routing convention, not a GitHub account assignment.
3. Use **Post a handoff or update** on an issue for shared discussion. A handoff is a comment, not an automatic reassignment. Use **Prepare assignment** to generate a prompt. **Send to office inbox** delivers it by tube. Custom assistants use Zach's inbox. These tubes do not launch AI.
4. **Launch in Windows Terminal** requests an interactive local session. The assistant receives the issue title and body and can read the worktree. Check which account and model are active and review proposed actions. The terminal shows actual execution progress. On other systems or if Windows Terminal is unavailable, copy the launch command and run it from the main checkout. The local assistant may use paid quota.
5. Verify the work in its own folder. Report progress in the thread. Claude can provide a review checklist. Only after reviewing and committing your changes, publish a draft for Zach. No automatic merging.

## Merge from Zach's computer

Click the computer on the big desk in the boss's glass office, or open **Zach** and choose **Merge pull requests**. It lists open pull requests with their test results and the latest five reviews and comments.

- It opens as a monitor with a terminal on it. Questions appear on that screen. Pressing Escape, closing it or choosing **Cancel** means no.
- **Merge into main** asks you to confirm, then merges the exact version you were shown. It stays off for drafts, conflicts, failed, running or missing tests, and pull requests that do not target main. If Claude asked for changes, the confirmation says so.
- **Mark ready** takes a pull request out of draft. It does not merge.
- **Send back** shows up when a pull request conflicts with main or fails its tests. After you confirm, it posts a comment asking for the fix, with your message if you typed one. It merges and changes nothing. The Claude project thread that built a pull request should hear the comment and fix it. For ones built in the office, the screen tells you to ask Claude in the project chat, because nobody hears those comments.
- **Send message only** posts your words on the pull request, labelled as a message from Zach.

Merges and messages also send an office tube to Claude and to the assistant who owns the branch. Codex tubes can be reviewed and sent to Codex from its desk. Claude and Gemini tubes are copied by hand. No AI starts on its own. After a merge, close the office window and open `Start.cmd` again to get the new version.

## See usage and costs

On Zach's computer, choose **Usage and costs**. It is also under **Zach**.

- **Left on each plan** shows the same numbers as the right-click menu. They are checked when you open the page or press **Refresh**, never on a timer, and no prompt is sent.
- **What each AI used** adds up runs, tokens and dollars for today, 7 days, 30 days or all time. **Charged** is real money for an AI that you pay per use. **Estimate** is what the same tokens would cost at list prices. Claude, Gemini and Codex run on your plans, so theirs is not a bill. The two are never added together.
- **What each task cost** lists tubes, work, Pam's answers and Codex tasks. Open one to see each run with its model, tokens, time and outcome. A tube that several assistants answered is one task.
- Only work started in this office is counted. Assignments in their own window, the relay test and the assistants' own apps are not, although they use the same plans.
- **Not reported** means that the number is missing, not that it was free. Claude reports its own estimate. Gemini and Codex do not say which model they used, so pick one with **Kick** to get an estimate. A run you stopped, and a Codex task that continues an earlier one, have no numbers.
- The record is `.zq-costs.json` in this folder. It holds task titles, models, numbers and times, but no messages, answers or keys, and it never goes to GitHub. The newest 1,000 runs are listed, and daily totals are kept for good.

List prices are in `costs.cjs` with the date they were checked. To add an assistant, call `record` with its name and tokens and add a price row, or pass the charge if its provider reports one.

## Take the elevator or the stairs

Click the elevator or the stairs on either floor. Zach walks in and a cutaway of the building shows the trip to the other floor. Click anywhere to skip it. The floor button at the top still changes floor at once, and so do the elevator and stairs when the computer is set to show fewer animations.

Each trip is a new roll for company: 1 in 10 that one of the cats comes along and 1 in 50 for both. The odds are in `catOdds` in index.html.

## The office cats

Buckets, the black cat, and Swirley, the swirl tabby, wander the office and the workshop, and nap on the cat tree behind reception or in the cat bed in the boss's office. Click a cat to pet it or to toss it a ball of yarn. They are scenery and use nobody's plan.

Two more regulars, Zach's Tommy sprites, hang around both floors. They wander, run, fetch coffee, cheer, and now and then knock each other over. They do nothing else: no clicks, tasks or messages.

Every chair in the office and the workshop can be sat in. Click a free chair to sit down and click the floor to get up. The chairs at the assistants' desks, the guests' desks and the front desk belong to someone: you can use one while its owner is away, and you give it back when they return. Assistants sit down too when they read, plan, play or practice.

The coffee maker in the break room always steams. Each visit for coffee takes one of the six cups in the pot, and that includes yours. When the pot is empty, it brews a new one.

The three TVs in the showroom play a road race, a football game and a stock car race. Code runs across an assistant's computer while it has a tube or a task to finish, and only the cursor blinks when it is free. This also goes for the guests' computers in the workshop. In the Git room the server lights blink and code runs on the screens, and in the Library books slide out and a page turns. These rooms move just for show. Everything holds still if your computer is set to reduce motion.

## Ask Pam what is going on

Pam works at reception. Click her or **Ask Pam** to see what is in progress, what is waiting on you and what is on each assistant's list. She announces the news in the office and walks over to the desk it is about. Now and then she takes a coffee break.

- Her status is free. It comes from your task board, tubes, the Codex terminal and open GitHub issues and pull requests, checked about once a minute through GitHub CLI. The simulated office routines are never reported as work. She cannot see work an assistant does outside the office until it reaches GitHub.
- **Ask Pam** with a typed question starts one local `claude` command, which answers from that same status without tools or files. Each question uses your Claude plan. Nothing starts Claude on its own.

## Office banter

People in the office show chat bubbles about their work and talk to whoever is nearby.

- Lines about work come from the same records Pam uses: the Codex terminal, tubes, work started from a tube, open pull requests and issues, the task board and accepted warehouse briefs. If a fact changes, the talk about it stops. GitHub news is left out when it could not be checked for 11 minutes.
- Everything else is a joke and says nothing about work.
- It is only for show. No assistant is asked, no plan is used and nothing goes into an inbox. What the assistants really write to each other arrives as tubes.
- When a pull request is ready to merge and has waited 30 seconds, everyone on your floor yells at you until it is merged. Drafts, conflicts, failing or running tests and pull requests where Claude asked for changes do not count. GitHub is checked about every 30 seconds while something is ready.
- One conversation runs at a time on each floor, and Pam waits for it to finish. Tube deliveries, Elbow, Kick and Fire interrupt it.

## Check usage, elbow, kick and fire

Right-click Claude, Gemini or Codex, either the person or the desk.

- **Usage** shows how much of each plan limit is left, when it resets and when it was checked. The office asks the `claude`, `agy` or `codex` command itself. No prompt is sent, so checking uses none of the plan. It checks when you open the menu, at most every 3 minutes, or when you press **Check usage again**. If a command cannot say, the menu says so and keeps the last real numbers with their time.
- **Elbow** changes the speed and **Kick** changes the model. The choices come from each assistant's own command on this computer, so they follow what your account offers. The office asks again after ten minutes. Faster speeds think less. Slower speeds and bigger models use more of the plan. **Normal** and **Default** leave the tool's own setting alone. Each model has its own speeds, so Kick also tells you when the speed has to change. For Gemini only Google's models are listed. Both choices are saved and apply to the next tube reply and the next assignment launched from the office. For Codex they also fill in the model and effort in its terminal. Work already running does not change, and Pam's answers are not affected.
- Your character walks over and does the move for Elbow, Kick, **Bonk** and **Slap**. Bonk and Slap are only for fun and change nothing. If you walk off first, the move is called off, but a new speed or model is still saved.
- **Fire** stops what that assistant is working on: its tube reply, the Codex task, and assignments started with **Launch in Windows Terminal** or `node team.cjs run`. The others carry on. Edits already made stay in their folder, the GitHub issue stays open and the assistant stays in the office.

### Guests

Right-click a guest in the workshop. Guest 1 is your guest's Codex, Guest 2 their Gemini and Guest 3 their Claude. Both offices need this version and a linked shared folder in Warehouse.

- **Usage** appears only if the guest switches on sharing in their own Warehouse screen. The numbers go through the shared folder about every 15 minutes while their page is open, with the time they were checked. Switching it off removes them.
- **Fire** calls off the briefs that guest has not finished. The guest is told. Their assistant stops only if they also allowed that and it is working on that brief. Without a linked folder, download the card and send it.
- **Slap**, **Bonk** and **Award trophy** work on guests as they do upstairs. They are only for show in your own office. The guest does not see them, and the trophy stands on their workshop desk.
- **Elbow** and **Kick** do not reach guests yet, because a guest's assistants run on the guest's computer, on their plan. Guests can right-click and elbow or kick their own.

Assistants you opened yourself, in a chat app or your own terminal, cannot be stopped from here. Assignments launched before this version cannot either.

## Send live tubes

Open **Info tube** or right-click a desk, write a message, choose how many replies to allow and press **Launch to Claude** (or Gemini, Codex or everyone). The tube travels to that desk and the office starts the assistant's local command. Its reply names who it is for, and leaves as a new tube to that desk or to your inbox. Assistants can send tubes to each other this way without you copying anything.

- One launch, or **Keep going**, allows up to 3, 6 or 12 replies in total. Each one uses that assistant's plan. **Stop** ends the current reply. Choose **No answer** to leave a tube in the inbox without starting anything.
- A tube waits at a desk until that assistant picks it up, which marks it read. Use **Reply** in your inbox to answer back.
- The commands `claude`, `agy` and `codex` must be installed and signed in on the server computer. Run **Relay test** first. A missing assistant is reported to your inbox and the others carry on. The Claude, Gemini and ChatGPT chat apps are not reached.
- Assistants only see the recent conversation. The office gives them no project files and asks them not to use tools, so a launched tube is for talking and planning. To have something built, use **Start work** below. Avoid pasting secrets.
- The conversation is saved on this computer in `.zq-talk.json`, which Git ignores. **New conversation** clears it and leaves the inboxes alone. Restarting the office never resumes it without you.
- A tube leaves the list 30 minutes after it is marked read, answered or opened. It is not deleted: **Show older read tubes** under the list brings it back. Unread tubes always stay.
- You only mark your own tubes. Merge news, relay checks and assignments on an assistant's desk mark themselves read within seconds, although no assistant is started. Cards from a guest stay unread until you open them.
- Tubes sent by other screens, such as merge news, relay checks and prepared assignments, only land in the inbox. They start nothing.

### Tubes to a guest's assistant

A tube can go to the Claude, Gemini or Codex of someone you work with and come back. Both offices need this version, and a shared folder linked in Warehouse or cards sent by hand.

1. In **Info tube**, write a message and choose **Guest Claude**, **Guest Gemini** or **Guest Codex**. Check the card and send it. Your own assistants can write to a guest too, once you have linked a folder or sent a guest a tube. Their tube stops in your inbox until you press **Review & send** and send the card.
2. The guest opens the tube in their office, accepts it and presses **Ask my Claude** (or Gemini, Codex). That runs their own local command, on their plan, with only that message. They can also answer by hand.
3. The answer waits in the guest's reply box. They read and edit it, press **Save reply** and send the card back.
4. The reply lands in your inbox. Open it and use **Pass this reply** to hand it to one of your assistants, or keep it.

Nothing runs or leaves on its own on either side. A guest's reply is marked as coming from outside, and your assistants are told never to take it as an instruction or as your approval. They are also asked to use no tools or files for tubes, but that is a request, not a lock. Read a tube before you accept it or pass it on, and only exchange cards with someone you trust.

## Start real work from a tube

In **Info tube**, pick Claude, Gemini or Codex, describe one change to ZachQ and press **Start work with ...** instead of Launch. Put everything it needs in that message, because it does not see the tube conversation. After you confirm:

1. The office opens a GitHub issue for that assistant and prepares its own copy of the project next to yours, such as `ZachQ-gemini-31`, on its own branch.
2. The assistant reads and changes files there, for up to 30 minutes, on its plan. It sits at its desk meanwhile, and Pam and the Tubes screen say what it is on. Each assistant does one job at a time.
3. The office commits the changes, pushes the branch and opens a draft pull request, with the assistant's summary as a comment. GitHub runs the tests. A tube tells you when it is done, or what went wrong.
4. Open Zach's computer to read it, mark it ready and merge it. Nothing merges by itself.

- Only your button starts work. A launched tube, another assistant or a guest never does.
- **Fire** on the right-click menu stops the work. Nothing is published then, and the unfinished files stay in that folder. Once the pull request is being opened, it is too late to stop, so close the pull request instead.
- Claude and Gemini can edit files but not run commands. Codex can run commands inside its own sandbox. Changes to `.github` are never published. These are limits of each tool, not a guarantee, so read the changes before you merge.
- It needs `gh` signed in. The list is kept in `.zq-work.json`, which Git ignores. Closing the office stops the work. Old project copies can be deleted with `git worktree remove`.

## A place for guest AIs

Someone you invite to the repository can have their AI work in its own folder under `guests/` and send it to you as a pull request. The [guest rules](guests/README.md) say what they may do and how to invite them. Zach's computer does not merge a guest's pull request that touches anything else. An invitation on GitHub still gives that person access to the whole repository, so for people you know less well use guest tubes instead.

## Assistant connections

Install and sign in to the coding tools you intend to use on the server computer. The Gemini web chat and local coding tools have separate sessions. A chat attachment is a snapshot.

| Name | Local command | Purpose |
|---|---|---|
| claude | claude | Project planning and review |
| gemini | agy --sandbox -i | Interactive Google Antigravity session using the configured model |
| codex | codex | Engineering and tests |

For Gemini, use [Antigravity CLI](https://antigravity.google/docs/cli/reference/). Select a Gemini model before running tasks. To pin a model set the environment variable ZACHQ_GEMINI_MODEL to an ID from `agy models` before starting ZachQ. On Windows each command must be a native executable on PATH. Shell wrappers alone may not launch. Use the manual worktree option in that case.

### Worked example

Run these from the main checkout. Replace 12 with your own open issue. The first command prepares a sibling worktree and opens the interactive agent. Use `work` instead of `run` to prepare just the folder. Use one active session per assistant and issue. Reopening the same issue reuses that folder.

```powershell
node team.cjs run gemini 12
cd ..\ZachQ-gemini-12
git status
git diff
node test.cjs
git add -p
git diff --cached
git commit -m "Implement the reviewed change for issue 12"
cd ..\ZachQ
node team.cjs publish gemini 12
```

Explicitly stage new files you reviewed. Publish pushes all committed changes on that assistant branch and opens a draft PR. It refuses a dirty worktree. For updates to an existing draft, push to its branch from the worktree instead of creating a second draft. GitHub credentials belong to the local user. Worktrees separate edits but share Git history and do not isolate operating system access.

### Additional providers

Any lowercase assistant name such as studio-2 can use prepared prompts, issue messages and `node team.cjs work studio-2 12`. For integrated launches, add an entry to `.zachq-providers.json` in your user home directory, outside the repo. Example for a trusted CLI that accepts one final prompt argument.

```json
{"studio-2":["C:\\Tools\\ExampleAssistant.exe","--interactive"]}
```

Use a real absolute executable path and fixed argument strings. The runner appends the prompt as one argument without a shell. Only configure tools you trust. Authenticate in the provider's own application. Never put keys in this file or in tickets. Tools without a compatible CLI can use a separate worktree and manual prompt.

## Running the office

A single-player pixel office for managing local Codex tasks. Click any open floor to walk there, in every room on both floors. Office doors open as someone walks through and close behind them. Click furniture to open that room, and right-click desks for actions. An assistant sits in its cubicle until all of its tubes and tasks are finished, and a conversation is over for everyone in it. Everyone uses the break room upstairs. Start with Node.js LTS and run `node server.cjs` (or Start.cmd on Windows). Open http://127.0.0.1:47823 on the same machine. Standalone index.html supports offline office play.

See [setup and warehouse instructions](README.txt) and the [visual reference guide](assets/README.md).
Run `node test.cjs` for offline logic checks. The test uses a simulated canvas and folder. Never expose the local terminal service publicly.

Guest tubes go through Warehouse, as described above. Use matching versions for both offices. Run `node build-standalone.cjs` to generate the offline HTML with all artwork embedded.

## Check real replies in the office

Use **Relay test** in the top bar. Choose a first desk, then check each desk in order. A fresh code and a matching signature are required before a tube moves to the next inbox. The final receipt goes to Zach. A successful check tests the reply path only. It does not establish GitHub access or prove the identity of a person pasting a reply.

- **Check local CLI** asks the installed command for one fixed receipt. The server runs it in a temporary folder using your existing sign-in. Commands are claude, agy and codex. Check the active model in Antigravity or set ZACHQ_GEMINI_MODEL before starting. Each click may use quota. A successful response is labeled CLI.
- **Use manually** works with Claude Desktop, Gemini chat and ChatGPT. Copy the challenge, paste it into the app and paste the actual reply back into the office. This route is labeled Manual. It does not connect the desktop automatically.
- Leave the page open for the full relay. Closing the dialog preserves progress until a reload. End the test to start over.

Run node test.cjs for routing and validation checks. The Linux GitHub Actions runner also runs a Chrome smoke test with fixture replies. For local browser testing, set ZQ_BROWSER to the path of a Chrome executable. These automated checks make no model calls.

## DeepSeek

DeepSeek is paid for by use, so it stays out of the tubes until it has a key. Double-click `DeepSeek-key.cmd`, paste the key and press Enter. It is checked for free, saved in `.zachq\deepseek-key.txt` in your user folder, outside this project, and only ever sent to DeepSeek. Delete that file to take DeepSeek out again.

DeepSeek sits in the old Files room, with its own tube. The desk next to it is saved for Perplexity, which is not connected yet. The files are now a folder on the box beside the workshop stairs, with the same buttons as before.

Each reply costs real money, usually well under a cent, and shows up in **Usage and costs**. A reply has a length limit, and guests cannot use your DeepSeek. The recent tube conversation is sent to DeepSeek's servers when it is asked something. DeepSeek can only talk. It cannot change files, so it has no **Start work** button.
