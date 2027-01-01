# ZachQ visual references

The game places everything on a 1344 × 756 layout, in top-left reference pixels. The office and warehouse pictures are 2688 × 1512, exactly twice that, and doors.webp is also double size. Gemini redrew both floors on 2026-12-28 with more detail in the same positions, and Claude fitted the pieces over the older pictures. Keep the 16:9 shape and the layout. The office and warehouse are floor backdrops. Gemini removed the painted people and floor markers on 2026-12-28, and only those spots differ from the source images. Walls, desks and doors must stay where they are, because `ground` in index.html holds the walkable floor and what hides people in the same pixels. The foreground warehouse worktable is reserved. Three other desks are contractor stations. The cyan whiteboard is on the east face of the right-hand station.

| File | Source | Purpose |
|---|---|---|
| office.webp | IMG_3551.webp | Main floor |
| warehouse.webp | IMG_3553.webp | Lower floor |
| crew.webp | IMG_3555.webp | Character poses and portraits |
| awards.webp | IMG_3556.webp | 15 desk collectibles |
| mail.webp | IMG_3557.webp | Capsule selector, tube hardware and status icon reference |

The original crew and mail boards are references only. The live office uses the following unmodified WebP sheets. Character rows run southeast, southwest, northwest, northeast. Each row has eight frames. The six tube strips each contain eight frames with proportional boundaries.

- Codex.webp from IMG_3558.webp
- Claude.webp from IMG_3559.webp
- Guest.webp from IMG_3560.webp
- code.webp from IMG_3561.webp
- research.webp from IMG_3562.webp
- plans.webp from IMG_3563.webp
- Gemini.webp from IMG_3564.webp
- urgent.webp from IMG_3566.webp
- build.webp from IMG_3567.webp
- priority.webp from IMG_3568.webp
- Zach.webp from IMG_3569.webp
- Pam.webp drawn by Gemini on 2026-12-28 for issue 18. Claude removed the green background and aligned the 32 frames to the same 128 × 128 grid. Her walk is four poses played twice. Gemini redrew this sheet and PamSit.webp the same day for issue 56, with a smaller head to match the other characters.

Gemini also drew the sitting sheets on 2026-12-28 and Claude cut them out. They are optional and are named PamSit.webp, CodexSit.webp, GeminiSit.webp, ClaudeSit.webp and GuestSit.webp. Each is 512 × 128 with one row of four frames: half seated, then three frames of typing. The chair base centre is at (64,116). Without a sheet the character stands at the seat.

ZachMoves.webp is Zach's kick, slap, bonk and elbow, one row each, drawn by Gemini on 2026-12-28 for issue 37. Claude removed the green background and aligned the frames to the 128 × 128 grid. Columns 1 to 4 face down-right: wind up, swing, contact, recover. Columns 5 to 8 are the same frames mirrored. Without it the moves still work, but Zach only stands there.

ZachBreaks.webp is what Zach does while standing still, drawn by Gemini on 2026-12-29. Claude removed the green background and aligned the frames to the 128 × 128 grid. Rows are playing a handheld, tapping a foot with arms crossed, a level-up cheer, and the handheld coming out of the jacket (reach, pull out, hold at the side, empty hands). Columns 1 to 4 face down-right and columns 5 to 8 are the same frames mirrored.

Guest1.webp, Guest2.webp and Guest3.webp are the three workshop guests, drawn by Gemini on 2026-12-28. Each is a normal 8 × 4 walk sheet with its own sitting sheet, such as Guest1Sit.webp. Claude cut them out, mirrored them for the opposite directions and repeated four poses to fill eight frames. A guest without a sheet wears Guest.webp.

Gemini drew the cats and their tree on 2026-12-28 for issue 32, and Claude cut them out. CatBlack.webp and CatTabby.webp are 512 × 640 with 128 × 128 frames. Four rows of four walking frames run southeast, southwest, northwest, northeast, and the left-facing rows are mirrored. The last row is two sitting and two napping frames. Feet are at y 122. CatTree.webp is one 128 × 128 frame with the front corner of its base at (64,122).

doors.webp holds the office doors, drawn by Gemini on 2026-12-28. The seven door areas listed in `doors` in index.html sit side by side, half open in the top row and fully open in the bottom row. The closed doors are part of office.webp, including the glass door Gemini added to the boss office. Without the sheet the doors stay shut.

Gemini drew the elevator ride on 2026-12-28 for issue 52, and Claude cut it out. ElevatorShaft.webp is the cutaway of the building, 1008 × 1792, with an empty shaft in the middle. ElevatorCar.webp is the car seen from the front, and ElevatorGate.webp is the folding gate, flat and fully shut. The game slants the gate into the cage doorways listed in `ways` in index.html. The cages themselves are part of office.webp and warehouse.webp. If any of the three is missing, the elevator changes floor at once.

On 2026-12-28 Claude painted the old terminal out of the boss office in office.webp, at Zach's request, and drew a cat bed and a dish of kibble on that side desk. `catBed` in index.html places a napping cat in it. On the same day Claude also cleared the message tubes that were painted inside the pipes in office.webp, warehouse.webp and doors.webp. The pipes stay, so the only tubes in them are the ones the game sends.

Stairwell.webp is the cutaway of the stairs, 1440 × 1080, drawn by Gemini on 2026-12-28. The steps run from the upper left to the lower right, and `flight` in index.html is the line that Zach and the cats follow. Without it the stairs change floor at once.

ZachBig.webp, CatBlackBig.webp and CatTabbyBig.webp are the large versions for the elevator and stairs scenes, drawn by Gemini on 2026-12-28 for issue 71. They are shown at their own size, so they stay sharp. ZachBig.webp is 1280 × 1280 with 320 × 320 frames: walking down to the right, walking up to the left, standing (smile, blink, look up, tap a foot) and sipping coffee. The cat sheets are 768 × 576 with 192 × 192 frames: walking down, walking up and sitting (calm, blink, tail flick, look up). Claude cut them out, mirrored the cats for the way up and joined legs from two of Gemini's drawings in four of each cat's walking frames. Feet are at 122/128 of the frame height. Without a large sheet the small one is enlarged.

CoffeeMaker.webp is the corner of the break room with the coffee maker, 168 × 288, placed at (286,0) over office.webp at half that size. It is cut from the redrawn office.webp, which has no painted steam or pot. The game draws the steam, the pot and the coffee. Without it the painted coffee maker in office.webp shows instead. If that part of office.webp changes, update this file too.

Screens.webp holds the moving pictures for the three showroom TVs, 640 × 270 with 160 × 90 frames, drawn by Gemini on 2026-12-28. Each row is one show of four frames: a road race, a stock car race and a football game. `tvs` in index.html places them on the TVs painted in office.webp. Without the sheet the painted pictures stay. The code on the assistants' computers is drawn by the game, at the places listed in `computers`.

DeepSeek.webp and DeepSeekSit.webp are a normal walk sheet and sitting sheet, drawn by Gemini on 2026-12-28. Claude cut them out, mirrored the opposite directions, repeated four poses to fill eight frames and widened them by 17% to match the others.

The Files room in office.webp became DeepSeek's room on 2026-12-29. Gemini drew the two desks and the file folder. Claude painted out the cabinets, set the desks in with the screens of Perplexity's switched off, and copied the chairs, tubes and mail boxes from the same picture. The folder is painted on the box beside the stairs in warehouse.webp.

Tommy1.webp and Tommy2.webp are two characters Zach made on 2026-12-31, cut by Claude from his tommy.png and tommy2.png onto the 128 × 128 grid. Tommy1 has curly hair and a moustache, and Tommy2 wears the blue shirt. Each is 1024 × 1664 with one row per act, in the order of `loaferRows` in index.html. Columns 1 to 4 face right and columns 5 to 8 are the same frames mirrored. Feet are at y 122. The loose coffee mugs at the top of tommy2.png are not used.
