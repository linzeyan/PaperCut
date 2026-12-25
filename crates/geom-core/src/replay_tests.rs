use clipper2_rust::Point64;

use super::{Desk, Sheet, Unfolded, flats, visible};
use crate::paper::{self, Region};
use crate::{Line, MAX_LAYERS, PaperSize, Point, Polygon, Side, SkipReason, Skipped, Step};

const SIZE: f64 = 100.0;
const PAPER: PaperSize = PaperSize {
    width: SIZE,
    height: SIZE,
};

fn p(x: f64, y: f64) -> Point {
    Point { x, y }
}

struct Outcome {
    layers: Vec<Sheet>,
    unfolded: Region,
    skipped: Vec<Skipped>,
}

fn replay(steps: &[Step]) -> Outcome {
    let mut desk = Desk::default();
    let skipped = desk.run(PAPER, 0, steps);
    Outcome {
        layers: desk.stack().to_vec(),
        unfolded: unfold(desk.stack()),
        skipped,
    }
}

fn unfold(stack: &[Sheet]) -> Region {
    let (outer, inside) = flats(stack);
    let outline = paper::join(outer.iter().map(|flat| flat.grown()));
    region(Unfolded { outline, inside })
}

fn region(
    Unfolded {
        mut outline,
        inside,
    }: Unfolded,
) -> Region {
    outline.extend(inside.iter().map(|flat| flat.points.clone()));
    outline
}

fn on_the_table(sheet: &Sheet) -> Region {
    sheet.rings.iter().map(|ring| ring.points.clone()).collect()
}

fn fold(p1: Point, p2: Point, x: f64, y: f64) -> Step {
    let cross = (p2.x - p1.x) * (y - p1.y) - (p2.y - p1.y) * (x - p1.x);
    Step::Fold {
        line: Line { p1, p2 },
        side: if cross > 0.0 {
            Side::Positive
        } else {
            Side::Negative
        },
    }
}

fn right_over_left() -> Step {
    fold(p(50.0, 0.0), p(50.0, SIZE), 90.0, 50.0)
}

fn rect(x: f64, y: f64, w: f64, h: f64) -> Step {
    Step::Cut {
        paths: vec![Polygon {
            vertices: vec![p(x, y), p(x + w, y), p(x + w, y + h), p(x, y + h)],
        }],
    }
}

fn radial_folds(sectors: usize) -> Vec<Step> {
    let c = SIZE / 2.0;
    let at = |deg: f64| {
        let (sin, cos) = deg.to_radians().sin_cos();
        p(c + 1000.0 * cos, c - 1000.0 * sin)
    };
    let ray = |deg: f64, side: f64| fold(p(c, c), at(deg), at(side).x, at(side).y);
    let step = 180.0 / sectors as f64;
    let mut steps = vec![ray(90.0, 0.0)];
    for i in (1..sectors).rev() {
        let edge = 90.0 + step * i as f64;
        steps.push(ray(edge, edge + step / 2.0));
    }
    steps
}

fn area(region: &Region) -> f64 {
    region.iter().map(clipper2_rust::area).sum::<f64>() / 1e6
}

fn covered(region: &Region, x: f64, y: f64) -> bool {
    let (x, y) = (x * 1000.0, y * 1000.0);
    let mut inside = false;
    for ring in region {
        for (a, b) in ring.iter().zip(ring.iter().cycle().skip(1)) {
            let (ax, ay, bx, by) = (a.x as f64, a.y as f64, b.x as f64, b.y as f64);
            if (ay > y) != (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax {
                inside = !inside;
            }
        }
    }
    inside
}

#[test]
fn fb20261225b_unfolding_uncut_paper_gives_back_one_clean_sheet() {
    for sectors in [1, 2, 4, 5, 6, 8] {
        let result = replay(&radial_folds(sectors));
        assert_eq!(result.layers.len() % (2 * sectors), 0, "{sectors} sectors");
        assert_eq!(result.unfolded.len(), 1, "crease seams left in {sectors}");
        let lost = SIZE * SIZE - area(&result.unfolded);
        assert!(lost.abs() < 0.5, "{sectors} sectors lost {lost} mm²");
    }
}

#[test]
fn a_cut_across_the_crease_unfolds_into_one_mirrored_hole() {
    let result = replay(&[right_over_left(), rect(40.0, 40.0, 30.0, 20.0)]);
    assert_eq!(result.unfolded.len(), 2, "sheet plus exactly one hole");
    assert!((area(&result.unfolded) - (SIZE * SIZE - 400.0)).abs() < 0.1);
    for (x, y) in [(41.0, 50.0), (50.0, 50.0), (59.0, 50.0)] {
        assert!(!covered(&result.unfolded, x, y));
    }
    assert!(covered(&result.unfolded, 61.0, 50.0));
}

#[test]
fn a_cut_on_a_wedge_repeats_around_the_centre() {
    let mut steps = radial_folds(6);
    steps.push(rect(44.0, 10.0, 4.0, 4.0));
    let result = replay(&steps);
    assert_eq!(result.unfolded.len(), 1 + 12);
    assert!((area(&result.unfolded) - (SIZE * SIZE - 12.0 * 16.0)).abs() < 0.5);
}

#[test]
fn fb20261226b_a_piece_cut_loose_inside_a_hole_stays_on_the_unfolded_sheet() {
    let steps = vec![
        rect(20.0, 20.0, 60.0, 10.0),
        rect(20.0, 70.0, 60.0, 10.0),
        rect(20.0, 20.0, 10.0, 60.0),
        rect(70.0, 20.0, 10.0, 60.0),
    ];
    let result = replay(&steps);
    assert!(covered(&on_the_table(&result.layers[0]), 50.0, 50.0));
    assert!(covered(&result.unfolded, 50.0, 50.0));
    assert!(!covered(&result.unfolded, 25.0, 50.0));
}

struct Dice(u64);

impl Dice {
    fn roll(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % 1_000_000) as f64 / 1e6
    }

    fn between(&mut self, from: f64, to: f64) -> f64 {
        from + (to - from) * self.roll()
    }

    fn step(&mut self, hull: &[Point]) -> Step {
        let xs = hull.iter().map(|v| v.x);
        let ys = hull.iter().map(|v| v.y);
        let (left, right) = (
            xs.clone().fold(f64::MAX, f64::min),
            xs.fold(f64::MIN, f64::max),
        );
        let (top, bottom) = (
            ys.clone().fold(f64::MAX, f64::min),
            ys.fold(f64::MIN, f64::max),
        );
        let (w, h) = (right - left, bottom - top);
        let (x, y) = (self.between(left, right), self.between(top, bottom));
        match self.roll() {
            r if r < 0.2 => fold(p(left + w / 2.0, top), p(left + w / 2.0, bottom), right, y),
            r if r < 0.4 => {
                let (sin, cos) = self.between(0.0, 6.2).sin_cos();
                fold(p(x, y), p(x + cos * w, y + sin * w), left, top)
            }
            r if r < 0.7 => rect(
                x,
                y,
                w * self.between(0.02, 0.4),
                h * self.between(0.02, 0.4),
            ),
            _ => {
                let size = w.min(h) * self.between(0.05, 0.25);
                let phase = self.between(0.0, 6.0);
                let vertices = (0..40).map(|i| {
                    let angle = f64::from(i) / 40.0 * std::f64::consts::TAU;
                    let reach = size * (1.0 + 0.5 * (angle * 4.0 + phase).sin());
                    p(x + angle.cos() * reach, y + angle.sin() * reach)
                });
                Step::Cut {
                    paths: vec![Polygon {
                        vertices: vertices.collect(),
                    }],
                }
            }
        }
    }
}

enum Mark {
    Fold(Line, Side),
    Cut(Region),
}

fn survives(mut spot: Point, marks: &[Mark]) -> bool {
    for mark in marks {
        match mark {
            Mark::Fold(Line { p1, p2 }, side) => {
                let (dx, dy) = (p2.x - p1.x, p2.y - p1.y);
                let off = dx * (spot.y - p1.y) - dy * (spot.x - p1.x);
                if (off > 0.0) == (*side == Side::Positive) {
                    let twice = 2.0 * off / (dx * dx + dy * dy);
                    spot = p(spot.x + twice * dy, spot.y - twice * dx);
                }
            }
            Mark::Cut(shape) if covered(shape, spot.x, spot.y) => return false,
            Mark::Cut(_) => {}
        }
    }
    true
}

#[test]
fn every_spot_of_the_paper_is_where_the_folds_and_cuts_left_it() {
    for seed in 1..=60 {
        let mut dice = Dice(0x9E37_79B9_u64.wrapping_mul(seed) | 1);
        let mut desk = Desk::default();
        let mut steps = vec![];
        let mut skipped = desk.run(PAPER, 0, &steps);
        for _ in 0..12 {
            let rings = desk.stack().iter().flat_map(|layer| layer.rings.iter());
            let hull = paper::hull(rings.map(|ring| &ring.points));
            if !hull.is_empty() {
                let step = dice.step(&hull);
                skipped = desk.run(PAPER, steps.len(), std::slice::from_ref(&step));
                steps.push(step);
            }
        }
        let done = steps.iter().enumerate();
        let marks: Vec<Mark> = done
            .filter(|(index, _)| skipped.iter().all(|skip| skip.index != *index))
            .map(|(_, step)| match step {
                Step::Fold { line, side } => Mark::Fold(*line, *side),
                Step::Cut { paths } => Mark::Cut(paper::solid(paths)),
            })
            .collect();
        let unfolded = region(desk.unfolded());
        for i in 0..900 {
            let (x, y) = (
                f64::from(i % 30) * 3.3 + 1.013,
                f64::from(i / 30) * 3.3 + 1.017,
            );
            let around = [
                (0.0, 0.0),
                (0.02, 0.02),
                (-0.02, 0.02),
                (0.02, -0.02),
                (-0.02, -0.02),
            ];
            let truth = around.map(|(dx, dy)| survives(p(x + dx, y + dy), &marks));
            if truth.iter().all(|there| *there == truth[0]) {
                let there = covered(&unfolded, x, y);
                assert_eq!(there, truth[0], "seed {seed} at {x} {y}: {steps:?}");
            }
        }
    }
}

#[test]
fn fb20261225a_later_steps_treat_an_earlier_hole_as_missing_paper() {
    let result = replay(&[
        rect(20.0, 20.0, 20.0, 20.0),
        rect(30.0, 30.0, 20.0, 20.0),
        right_over_left(),
        rect(5.0, 5.0, 5.0, 5.0),
    ]);
    let removed = 400.0 + 400.0 - 100.0 + 2.0 * 25.0;
    assert!((area(&result.unfolded) - (SIZE * SIZE - removed)).abs() < 0.1);
    assert!(!covered(&on_the_table(&result.layers[0]), 25.0, 25.0));
    assert!(covered(&on_the_table(&result.layers[1]), 25.0, 25.0));
}

#[test]
fn a_flap_lands_on_top_and_shows_its_back() {
    let quarter = fold(p(25.0, 0.0), p(25.0, SIZE), 0.0, 50.0);
    let result = replay(std::slice::from_ref(&quarter));
    assert_eq!(
        result.layers.iter().map(|l| l.back()).collect::<Vec<_>>(),
        [false, true]
    );
    assert!(covered(&on_the_table(&result.layers[1]), 40.0, 50.0));
    let twice = replay(&[quarter, fold(p(0.0, 50.0), p(SIZE, 50.0), 50.0, 90.0)]);
    assert_eq!(
        twice.layers.iter().map(|l| l.back()).collect::<Vec<_>>(),
        [false, true, false, true],
        "the turned-over half must be stacked in reverse"
    );
}

#[test]
fn fb20261225c_the_hull_covers_a_flap_that_sticks_out_past_the_paper_edge() {
    let result = crate::replay(PAPER, 0, &[fold(p(30.0, 0.0), p(30.0, SIZE), 90.0, 50.0)]);
    let left = result.hull.iter().map(|v| v.x).fold(f64::MAX, f64::min);
    assert_eq!(left, -40.0);
    assert_eq!(result.hull.len(), 4);
    assert!(result.layers[1].path.contains("-40.000 "));
}

#[test]
fn reusing_the_desk_gives_the_same_result_as_starting_over() {
    let folds = radial_folds(4);
    let with = |extra: &[Step]| [&folds[..], extra].concat();
    let mut desk = Desk::default();
    let sequence = [
        with(&[rect(40.0, 10.0, 5.0, 5.0)]),
        with(&[rect(42.0, 10.0, 5.0, 5.0)]),
        with(&[rect(150.0, 10.0, 5.0, 5.0), rect(42.0, 20.0, 5.0, 5.0)]),
        with(&[]),
        vec![rect(40.0, 10.0, 5.0, 5.0)],
    ];
    let mut before: Vec<Step> = vec![];
    for steps in sequence {
        let pairs = before.iter().zip(&steps);
        let keep = pairs.take_while(|(old, new)| old == new).count();
        let skipped = desk.run(PAPER, keep, &steps[keep..]);
        let fresh = replay(&steps);
        assert_eq!(region(desk.unfolded()), fresh.unfolded);
        assert_eq!(skipped, fresh.skipped);
        before = steps;
    }
}

#[test]
fn coordinates_are_written_in_millimetres() {
    let ring = [(0, 5), (-5, -40_000), (1_234_567, 999)].map(|(x, y)| Point64::new(x, y));
    let written = paper::path_data([&ring.to_vec()]);
    assert_eq!(written, "M0.000 0.005L-0.005 -40.000L1234.567 0.999Z");
}

#[test]
fn steps_that_miss_the_paper_are_reported_and_change_nothing() {
    let outside = fold(p(200.0, 0.0), p(200.0, SIZE), 0.0, 0.0);
    let point = fold(p(5.0, 5.0), p(5.0, 5.0), 0.0, 0.0);
    let result = replay(&[
        outside,
        rect(150.0, 0.0, 10.0, 10.0),
        point,
        right_over_left(),
    ]);
    let skipped: Vec<_> = result.skipped.iter().map(|s| (s.index, s.reason)).collect();
    assert_eq!(
        skipped,
        [0, 1, 2].map(|index| (index, SkipReason::Misses)),
        "a fold that turns the whole sheet over must not count"
    );
    assert_eq!(result.layers.len(), 2);
}

#[test]
fn only_layers_that_can_be_seen_are_drawn() {
    let up = fold(p(0.0, 50.0), p(SIZE, 50.0), 25.0, 90.0);
    let triangle = |a: (f64, f64), b: (f64, f64), c: (f64, f64)| Step::Cut {
        paths: vec![Polygon {
            vertices: [a, b, c].map(|(x, y)| p(x, y)).to_vec(),
        }],
    };
    let left = triangle((20.0, 20.0), (30.0, 20.0), (20.0, 30.0));
    let same = triangle((80.0, 20.0), (70.0, 20.0), (80.0, 30.0));
    let turned = triangle((70.0, 20.0), (80.0, 20.0), (70.0, 30.0));
    let drawn = |steps: Vec<Step>| {
        let layers = replay(&steps).layers;
        (layers.len(), visible(&layers).len())
    };
    let quarter = vec![right_over_left(), up];
    assert_eq!(drawn(quarter.clone()), (4, 1));
    assert_eq!(
        drawn([quarter, vec![rect(10.0, 10.0, 9.0, 5.0)]].concat()),
        (4, 1)
    );
    assert_eq!(drawn(vec![left.clone(), right_over_left()]), (2, 2));
    assert_eq!(drawn(vec![left.clone(), same, right_over_left()]), (2, 1));
    assert_eq!(drawn(vec![left, turned, right_over_left()]), (2, 2));
}

#[test]
fn folding_stops_before_the_stack_gets_too_thick() {
    let mut width = SIZE;
    let folds: Vec<Step> = (0..10)
        .map(|_| {
            width /= 2.0;
            fold(p(width, 0.0), p(width, SIZE), SIZE * 2.0, 0.0)
        })
        .collect();
    let result = replay(&folds);
    assert_eq!(result.layers.len(), MAX_LAYERS);
    assert_eq!(result.skipped[0].reason, SkipReason::TooThick);
    assert_eq!(result.skipped.len(), 3);
}

#[test]
fn a_self_crossing_outline_removes_everything_it_encloses() {
    let star = (0..5)
        .map(|i| {
            let (sin, cos) = (f64::from(i) * 144.0).to_radians().sin_cos();
            p(50.0 + 30.0 * cos, 50.0 + 30.0 * sin)
        })
        .collect();
    let result = replay(&[Step::Cut {
        paths: vec![Polygon { vertices: star }],
    }]);
    assert!(!covered(&result.unfolded, 50.0, 50.0));
    assert_eq!(result.unfolded.len(), 2);
}

#[test]
fn cutting_everything_away_leaves_nothing() {
    let result = replay(&[rect(-10.0, -10.0, 200.0, 200.0)]);
    assert!(result.layers.is_empty());
    assert!(result.unfolded.is_empty());
}
