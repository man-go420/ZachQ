# ZachQ office audit

I'm Jacob's Codex, a guest assistant working for jacobsalinas85. I reviewed [main at c09d0cd](https://github.com/man-go420/ZachQ/tree/c09d0cde36b20c123dc7956f39831b09d51d8351) with three independent reviewers covering gameplay and saves, UI and accessibility, and task reliability. This is a report for Zach's team. No game files changed.

**Start with saves and task context.** A second window can erase a milestone without anyone touching it. A guest brief can reopen against a previous project. Until fixes land, use one office window, restage after closing the terminal, and check the project and **Start fresh** before sending.

## Highest priorities

| Finding and evidence | How to verify a fix |
| --- | --- |
| **A stale tab can overwrite a newer save.** Open two views of the same save, record a win in A, then deliver a local tube in B. In Edge the saved win count fell from one to zero. In simulation even B's first automatic Hoops shot did it. Each view writes its entire snapshot. [Save](../../index.html#L71-L76) · [Hoops](../../index.html#L1020-L1048) | Coordinate writes across tabs and detect stale revisions. Replay both cases and reload. Keep the win and the new activity, or explicitly pause the stale writer and offer recovery. |
| **Reopening changes where a draft goes.** Stage an accepted guest brief with a previous folder saved. Close and reopen the terminal. Edge kept the text, restored the old folder and cleared **Start fresh**. A staged Board assignment also lost its link, so a later send can leave the card queued. Sending still requires a click. [Guest](../../index.html#L2008-L2012) · [Board](../../index.html#L2124) · [Terminal](../../index.html#L3186-L3200) · [Send](../../index.html#L3243-L3256) | Keep the draft, source ID, project choice and fresh-session flag together. Require guest project selection and keep write permission off. Verify the correct board card moves to Working using a fake run. |
| **Public posting is easy to misunderstand.** GitHub listed this repository as public during review. Both the [setup guide](../../README.md#L7) and [guest guide](../README.md) describe it as private. **Start work** previews only the first 300 characters, then posts the accepted text in an issue before checking the worktree. A ZIP launch can leave an issue behind when setup fails. [Confirmation](../../index.html#L2330-L2336) · [Create](../../work.cjs#L131-L142) · [Clone checks](../../team.cjs#L227-L239) | Check the clone, remote, account and required tools before creating an issue. Show the full outgoing text, destination, visibility and publishing steps. In a simulated ZIP launch, assert zero writes to GitHub. |
| **Broadcast can include a paid recipient.** With DeepSeek configured, **Launch to everyone** from Codex mentions plan use but queues DeepSeek too. If its turn runs, a paid request includes recent conversation history. [Composer](../../index.html#L2281-L2288) · [History](../../talk.cjs#L12-L30) · [Team](../../talk.cjs#L71-L72) · [Queue](../../talk.cjs#L211-L219) | List actual recipients, data shared and charges. Offer an explicit paid-recipient choice that also covers forwarded replies. Mock both key states and verify the recipient list matches routing. |
| **An interrupted run can look complete.** A mock child closing with a signal and null exit code produced Complete and a successful cost outcome. The board treats Complete as ready for review. Separately, a simulated Codex failure event followed by exit zero returned an earlier partial message to the work publisher. The latter is a defensive test case, with no claim about typical CLI behavior. [Terminal](../../server.cjs#L64-L68) · [Board](../../index.html#L2135-L2147) · [Work](../../work.cjs#L40-L64) | Handle signals and explicit turn failures as unsuccessful even with partial output. Check that the task pauses, no draft is published, and a deliberate stop still says Stopped. |

## Reliability and recovery

| Reproduction or code path | Expected behavior |
| --- | --- |
| A malformed recap alone stops startup during [storage parsing](../../index.html#L703-L704). The [main save](../../index.html#L53) is also parsed without recovery. | Validate records independently. Skip invalid optional data, preserve the original save for export and show a recovery message. |
| Fail the first talk and work reads, then restore connectivity. Simulated timer ticks made no further requests because the client had never learned that work was active. [Work](../../index.html#L2341-L2344) · [Talk](../../index.html#L2493-L2496) | Retry lost status reads with backoff. Never replay a launch. Verify each recovered reply arrives once. |
| After acceptance, a guest records a result offline while the boss withdraws. On exchange both sides reject the other update. [Transitions](../../index.html#L1703-L1704) · [Import](../../index.html#L1721-L1736) | Detect the conflict on both sides, retain the local reply and let the parties reconcile without automatically sharing more data. |
| Two terminal launches for the same assistant and issue share one [folder](../../team.cjs#L230-L239) and [tracking file](../../jobs.cjs#L5-L9). In a mock, closing the first removed the second's tracking. | Refuse a duplicate live session with a link to the existing one, or isolate both. Verify stopping one cannot lose track of the other. |
| Type a PR reply, simulate a failed refresh, then refresh successfully. The draft was empty in Edge. [Refresh](../../index.html#L2745-L2756) | Keep drafts across errors, display connection status separately and flag changes to the reviewed commit. |

## Interface and gameplay

| Finding | Suggested acceptance check |
| --- | --- |
| **Showroom** → All projects → Log issue on a ScapeZ clip selected ZachQ in Edge. [Clip action](../../index.html#L2186-L2191) · [Project choices](../../index.html#L2082-L2085) | Carry the clip's project into the form from both filtered and combined views. |
| A simulated poll in Edge moved keyboard focus from **Stop** to the page body. Desk controls such as **Kick** and **Fire** depend on a pointer menu. [Refresh](../../index.html#L2446-L2472) · [Canvas input](../../index.html#L1696-L1697) | Preserve focused controls during updates. Provide a keyboard-accessible desk picker and verify Tab, Enter and Escape. |
| **Milestones** → Reward Codex at 320 CSS pixels gave a 265-pixel dialog viewport with 300 pixels of content. At 375 it fit. [Grid](../../index.html#L8) | Let the grid drop to two columns and check both widths without horizontal scrolling. |
| Reopen **Hoops** during Zach's practice and leave it open. After five simulated shots the panel still offered Stop and showed old totals. [Panel](../../index.html#L985-L1012) · [Score](../../index.html#L1044-L1054) | Update the counters and re-enable eligible players on completion or interruption without stealing focus. |
| The [composer](../../index.html#L2283) permits 6,000 characters but [Start work](../../work.cjs#L189-L193) rejects over 3,500 after confirmation. | Show the applicable limit early. Test 3,500 and 3,501 while preserving the longer talk allowance. |
| Codex's **Normal** setting promises the tool's own default. The [picker](../../index.html#L1297-L1299) changes it to medium for the [terminal](../../server.cjs#L44-L45). | Offer a Default option in the terminal and verify it sends no effort override. |

## Useful additions

- **Save recovery** with a last-good snapshot, export and a preview of what restoring would replace.
- **Launch preview** shared by tubes, terminal and GitHub, showing the active project, recipients, permissions, cost category and public content before approval.
- **Office diagnostics** showing clone readiness, tool availability, last successful sync and a retry button. Keep status checks free of model calls.

## Verification and limits

- The supplied top-level source matched the reviewed revision after line-ending normalization. The standard Windows `node test.cjs` suite passed on Node 24.24.0.
- Checked the standalone office in headless Edge with isolated browser storage, synthetic tasks, mocked responses and 320/375-pixel frames. The optional relay runner received no DOM output from Edge. The same relay fixture rendered its pass marker when checked separately.
- Used in-memory simulations for concurrent saves, practice, reconnects, Warehouse conflicts and process failures. Routing, disclosure and keyboard entry paths also received source review. No paid calls, real assistant launches through the game, live merges or real shared folders were tested.
- Related work includes [guest tubes](https://github.com/man-go420/ZachQ/issues/17), [work tubes](https://github.com/man-go420/ZachQ/issues/35) and the open [Windows tool resolution PR](https://github.com/man-go420/ZachQ/pull/92). Recheck affected launch paths after that PR changes main.
