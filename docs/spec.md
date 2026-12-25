# PaperCut

Fold a sheet of paper on screen, cut it with scissors, and see it unfolded. Everything runs in
the browser; there is no backend.

## What a person does

1. Fold, as often as wanted and in any order:
   - drag any spot of the paper to where it should land;
   - draw a line across the paper, and it folds along that line on release;
   - or start from a ready-made fold: one to six straight halves, one to six diagonal halves, or 4,
     5, 6 or 8 petals. The fold tool stays in hand, so folding can go on from there.
2. Cut: draw freehand, click a polygon, or drag a rectangle or a circle. The cut happens when the
   pointer is released, or when the polygon is closed.
3. Watch both halves of the window: the folded paper on the left and the unfolded sheet on the
   right. Both follow the pointer while it is still moving.
4. Keep it: PNG (2400 px on the long side), SVG (real size in millimetres), or a JSON file that
   can be opened again. The current work is also kept in the browser between visits; when the
   browser refuses to keep it, the app says so and asks to save the file.

Folding again after a cut is allowed. Every step can be undone, or removed from the list at the
bottom. Starting a new sheet, changing the paper size and opening a file can be undone too.

## Rules

- The paper is a rectangle, 10 to 2000 mm on each side.
- Picking up `from` and dropping it at `to` folds along the perpendicular bisector of the two
  points; the half that holds `from` moves, lands on top and shows its back.
- Drawing a line folds the side that does not hold the centre of gravity of the folded outline, so
  the small part moves.
- Straight halves fold down the middle first, then always across the longer side, so the paper
  stays a square or a rectangle. Diagonal halves fold corner to corner and then halve the triangle
  every time; they need a square sheet. Each half fold doubles the copies of a cut.
- A fold that would move all of the paper, or none of it, is refused with a message. So is a fold
  that would make more than 128 layers.
- A cut goes through all layers. A cut that touches no paper is refused with a message.
- A step that stops reaching the paper because an earlier one was removed stays in the list,
  marked as having no effect.
- An outline that crosses itself removes everything it encloses.
- The unfolded sheet shows no creases.
- A piece that was cut loose stays where it is, on the folded paper and on the unfolded sheet.
- Of layers that lie exactly on each other only the top one is drawn.
- The interface is in English and Traditional Chinese.

## How it is built

- `crates/geom-core`: the geometry, in Rust, compiled to WebAssembly. One function, `replay`,
  takes the steps that changed since the last call and returns SVG path data for the folded layers
  and the unfolded sheet. It remembers the paper after every step, and outlines that a step did not
  touch are shared. Polygon operations use Clipper on integers of 1/1000 mm.
- `web`: React and SVG. A gesture becomes a step (`geometry/gesture.ts`), a step is added to the
  scenario, and the scenario is replayed. Nothing derived from it is stored.

A scenario file:

```json
{
  "version": 1,
  "paper": { "width": 300, "height": 300 },
  "steps": [
    {
      "type": "fold",
      "line": { "p1": { "x": 150, "y": 0 }, "p2": { "x": 150, "y": 300 } },
      "side": "positive"
    },
    {
      "type": "cut",
      "shape": "polygon",
      "paths": [{ "vertices": [{ "x": 20, "y": 20 }, { "x": 60, "y": 20 }, { "x": 40, "y": 60 }] }]
    }
  ]
}
```

`side` names the half that moves: positive is where the cross product of `p2 - p1` and the point
is positive. `shape` is `freehand`, `polygon`, `rect` or `circle` and only names the step.

## Not included

- Paper that is not a rectangle.
- Working out the folds from a finished pattern.
- Paper thickness and other physics.
