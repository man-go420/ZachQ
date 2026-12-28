ZachQ 0.10 | Windows local prototype
Extract everything before launching. Start.cmd needs Node.js LTS on PATH.
For live work, open a terminal and check codex --version and codex login status.
If missing, install the official CLI with npm install -g @openai/codex
Then run codex login and reopen Start.cmd. The desktop app alone may not expose the CLI.
Open http://127.0.0.1:47823/ if your browser doesn't launch. Keep the console open.
Open index.html directly for offline play only.

Click the floor to walk, or click a room or desk to approach it. Right-click for actions.
Open terminal, enter a full existing project folder and try "Summarize this folder without changing anything."
Only use trusted projects. This runs your local CLI with its existing login, configurations and limits.
Edits are off by default. Use version control. Stopping a task cannot undo prior actions.
The server binds only to loopback. Do not expose it to your network. Use Fire before exiting.
Closing a tab doesn't stop work. Ctrl+C in the launcher stops the service.
Only tasks launched by this server appear. Activity and thread linkage reset at server restart.
Model field takes an actual supported CLI identifier. Leave blank for the default.
Right-click an assistant for usage, Elbow (speed), Kick (model) and Fire (stop its work). Retry quota errors manually.
Mail, appearance, project path, settings and awards use browser local storage. Avoid sensitive notes.
Showroom copies are stored locally in IndexedDB. Keep originals. No outside agent access or automatic GitHub sync.

Architecture: one local player. Actor movement is stored per player. Award, milestone and mail actions are owner-only. Guest worker registration is separate from player presence. No network guest adapter ships here. Future pairing requires authenticated opt-in on the guest device, task acceptance, scoped project permissions, result reporting and revocation. Never forward the local terminal port. The registry is a programming interface, not a security boundary.

Warehouse exchange (two independent single-player installations)
1. Boss opens Warehouse, enters a project and assignment, then creates a dispatch. Download the card and send it privately, or link a dedicated synced folder and click Send to folder.
2. Guest opens Warehouse on their own device, switches to guest and imports the card or links the same synced folder. Use Edge or Chrome on localhost for folder mode. Reselect the folder each session.
3. Inspect the brief, accept or decline, then send that status. Accepted work can be staged for the guest's own Codex. Review the prompt, pick a trusted local project and explicitly send. You may also work manually.
4. Return to the card, enter a reviewed reply or pull-request link, save and send it. Boss reviews, closes, and sends the closure back.
Shared folders need an existing sync service. Both parties see the plain text cards. No sender verification, credentials, automatic execution, automatic sharing of output or live presence. Restrict folder access and keep private material out. Disconnect stops scanning but leaves copies on disk. Use a separate folder outside project repositories. Browser roles are interface modes, not account permissions. Use one installation per participant.
Optional artwork instructions are in assets/README.md. Update the local files after merging.

0.4 | Tubes, project board and showroom
Right-click any employee desk and choose Send tube, or open Tubes and choose a recipient. Launch stores a local message. Each desk has an inbox, unread count and a manual copy option. Your office tube opens Zach's inbox. The suggestion box starts a route from the mail room. Rapid launches play in sequence.
Codex inbox: Review & send to Codex stages the message. Select the project and press Send to Codex to run it. Check Tube final reply to my office for a return capsule (on by default for staged tubes). Leave the office running until delivery. The final logged message may be truncated. With the local server running, a tube launched from your office can be answered by Claude, Gemini or Codex. See Send live tubes in README.md. Choose No answer to only leave it in the inbox.
Board or conference room: create a task, flag priority, stage it for Codex, or prepare a guest dispatch. A separate manual review step is available for work done outside the game. Approve adds a milestone. Stopped and failed runs pause. The archive, testing, Git and coffee visits are visual interpretations of CLI events.
Showroom: choose a project and import clips or screenshots. Log issue starts a brief with a filename, not an attachment. Stored data includes task summaries, excerpts of results, mail and imported media in this browser profile. Clearing site data removes it. File mode and localhost have separate storage. Avoid confidential material.

0.5 | Guest tubes
Use this version on both computers. In Warehouse, choose boss on the sender and guest on the receiver. Use a dedicated synced folder or manually exchange the downloaded JSON cards as described above.
Boss opens Tubes, types a message and chooses Guest Codex, Guest Claude or Guest Gemini. Review the dispatch and click Send to folder or Download card. Launch to a local desk stays local.
Guest opens the destination inbox under Tubes and clicks Review dispatch, or opens the offer in Warehouse. Accept, then press Ask my Claude, Gemini or Codex to have your own assistant draft the reply. You can also stage a Codex prompt or copy the message by hand. Nothing runs until you press it.
Return to Warehouse, open the accepted dispatch, enter a reviewed reply, click Save reply and send the card. It arrives in Zach's inbox once the boss imports it or folder sync completes. The terminal's optional local reply checkbox does not share output with the boss.

0.6 | Inbox signals
Unread messages light up the Info tube button and put a clickable capsule with a count at the receiving station. Click Info tube for unread previews or New tube to compose. Mark local messages read or open a guest dispatch to clear its signal. Guest signals appear on the receiving computer after import or folder sync. The sender does not see remote unread counts.

0.7 | Warehouse whiteboard
Click the whiteboard in the bottom-right room or choose Warehouse > Project whiteboard. Each person uses their own installation. Set boss and guest roles in Warehouse.
Boss: write a short update, select tasks, and preview exactly what will be shared. Publish to the linked folder or download the preview and privately send it to the guest. Only the note and selected project names, task titles, priorities and phases are included with the timestamp. Check titles for sensitive details.
Guest: link the same synced folder or import the downloaded JSON in Warehouse. Read the board without accepting a task. Progress counts only shared tasks. The last received board stays available offline.
Publish again to update the snapshot. A blank publication clears the displayed board when received. Earlier downloads may remain. Use one boss per shared folder and keep device clocks accurate. Shared files do not authenticate authors. Do not expose the local server.

0.8 | Two floors
Extract the whole folder. Open index.html for offline play. Use Start.cmd for the local Codex terminal on Windows.
Hover a station to see its name. Click to walk to it. Travel by clicking the stairs or elevator or use the floor shortcut. Movement follows the nearest aisle. The guest whiteboard is the cyan panel facing the elevator downstairs. The three contractor desks open shared tools. They do not indicate live presence. The foreground desk is reserved.
Right-click an upstairs AI room to award a collectible. The first is available immediately and each milestone unlocks another. The supplied character sheet replaces the old color picker. All five characters use directional walk cycles. The six tube styles animate during transit. The two backgrounds retain some static characters and capsules.

0.9 | Living Office
Use Studio in the header to check the real local time, both floors, shared memories and the latest welcome-back recap. The Studio button highlights after at least one minute away. The simulation updates routines in 30-second blocks. Hour-of-day preferences use the local clock. The recap includes up to seven days of catch-up. Guests are simulated local characters, independent of another person's online status.
The Node service runs the simulation even without a tab and saves it in .zq-life.json beside server.cjs. Keep this file with your installation when updating. Standalone play stores the simulation in browser storage and catches up when you reopen the same file. The service and standalone sessions are separate. The standalone HTML can be built with node build-standalone.cjs. Open it in a browser that allows JavaScript and local storage.
Employee movements, speech bubbles, practice, friendly competition and breaks are cosmetic. No needs, penalties or automatic prompts. A CLI runs only for a Codex task, relay check or live tube you send. Assignments take priority immediately. Existing poses and temporary scripted lines provide the animation and dialogue. Guest behavior, including the arcade and basketball, stays downstairs.
