use super::{Desk, Sheet, unfold};
use crate::paper::Region;
use crate::{
    Line, MAX_LAYERS, PaperSize, Point, Polygon, Scenario, Side, SkipReason, Skipped, Step,
};

const SIZE: f64 = 100.0;

fn p(x: f64, y: f64) -> Point {
    Point { x, y }
}

fn scenario(steps: Vec<Step>) -> Scenario {
    Scenario {
        paper: PaperSize {
            width: SIZE,
            height: SIZE,
        },
        steps,
    }
}

struct Outcome {
    layers: Vec<Sheet>,
    unfolded: Region,
    skipped: Vec<Skipped>,
}

fn replay(scenario: &Scenario) -> Outcome {
    let mut desk = Desk::default();
    let (stack, skipped) = desk.run(scenario);
    Outcome {
        layers: stack.to_vec(),
        unfolded: unfold(stack),
        skipped,
    }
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
fn unfolding_uncut_paper_gives_back_one_clean_sheet() {
    for sectors in [1, 2, 4, 5, 6, 8] {
        let result = replay(&scenario(radial_folds(sectors)));
        assert_eq!(result.layers.len() % (2 * sectors), 0, "{sectors} sectors");
        assert_eq!(result.unfolded.len(), 1, "crease seams left in {sectors}");
        let lost = SIZE * SIZE - area(&result.unfolded);
        assert!(lost.abs() < 0.5, "{sectors} sectors lost {lost} mm²");
    }
}

#[test]
fn a_cut_across_the_crease_unfolds_into_one_mirrored_hole() {
    let result = replay(&scenario(vec![
        right_over_left(),
        rect(40.0, 40.0, 30.0, 20.0),
    ]));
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
    let result = replay(&scenario(steps));
    assert_eq!(result.unfolded.len(), 1 + 12);
    assert!((area(&result.unfolded) - (SIZE * SIZE - 12.0 * 16.0)).abs() < 0.5);
}

#[test]
fn later_steps_treat_an_earlier_hole_as_missing_paper() {
    let result = replay(&scenario(vec![
        rect(20.0, 20.0, 20.0, 20.0),
        rect(30.0, 30.0, 20.0, 20.0),
        right_over_left(),
        rect(5.0, 5.0, 5.0, 5.0),
    ]));
    let removed = 400.0 + 400.0 - 100.0 + 2.0 * 25.0;
    assert!((area(&result.unfolded) - (SIZE * SIZE - removed)).abs() < 0.1);
    assert!(!covered(&result.layers[0].region, 25.0, 25.0));
    assert!(covered(&result.layers[1].region, 25.0, 25.0));
}

#[test]
fn a_flap_lands_on_top_and_shows_its_back() {
    let quarter = fold(p(25.0, 0.0), p(25.0, SIZE), 0.0, 50.0);
    let result = replay(&scenario(vec![quarter.clone()]));
    assert_eq!(
        result.layers.iter().map(|l| l.back()).collect::<Vec<_>>(),
        [false, true]
    );
    assert!(covered(&result.layers[1].region, 40.0, 50.0));
    let twice = replay(&scenario(vec![
        quarter,
        fold(p(0.0, 50.0), p(SIZE, 50.0), 50.0, 90.0),
    ]));
    assert_eq!(
        twice.layers.iter().map(|l| l.back()).collect::<Vec<_>>(),
        [false, true, false, true],
        "the turned-over half must be stacked in reverse"
    );
}

#[test]
fn the_hull_covers_a_flap_that_sticks_out_past_the_paper_edge() {
    let result = crate::replay(&scenario(vec![fold(
        p(30.0, 0.0),
        p(30.0, SIZE),
        90.0,
        50.0,
    )]));
    let left = result.hull.iter().map(|v| v.x).fold(f64::MAX, f64::min);
    assert_eq!(left, -40.0);
    assert_eq!(result.hull.len(), 4);
    assert!(result.layers[1].path.contains("-40.000 "));
}

#[test]
fn reusing_the_desk_gives_the_same_result_as_starting_over() {
    let folds = radial_folds(4);
    let with = |extra: &[Step]| scenario([&folds[..], extra].concat());
    let mut desk = Desk::default();
    let sequence = [
        with(&[rect(40.0, 10.0, 5.0, 5.0)]),
        with(&[rect(42.0, 10.0, 5.0, 5.0)]),
        with(&[rect(150.0, 10.0, 5.0, 5.0), rect(42.0, 20.0, 5.0, 5.0)]),
        with(&[]),
        scenario(vec![rect(40.0, 10.0, 5.0, 5.0)]),
    ];
    for scenario in &sequence {
        let (stack, skipped) = desk.run(scenario);
        let fresh = replay(scenario);
        assert_eq!(unfold(stack), fresh.unfolded);
        assert_eq!(skipped, fresh.skipped);
    }
}

#[test]
fn steps_that_miss_the_paper_are_reported_and_change_nothing() {
    let outside = fold(p(200.0, 0.0), p(200.0, SIZE), 0.0, 0.0);
    let point = fold(p(5.0, 5.0), p(5.0, 5.0), 0.0, 0.0);
    let result = replay(&scenario(vec![
        outside,
        rect(150.0, 0.0, 10.0, 10.0),
        point,
        right_over_left(),
    ]));
    let skipped: Vec<_> = result.skipped.iter().map(|s| (s.index, s.reason)).collect();
    assert_eq!(
        skipped,
        [0, 1, 2].map(|index| (index, SkipReason::Misses)),
        "a fold that turns the whole sheet over must not count"
    );
    assert_eq!(result.layers.len(), 2);
}

#[test]
fn folding_stops_before_the_stack_gets_too_thick() {
    let mut width = SIZE;
    let folds = (0..10)
        .map(|_| {
            width /= 2.0;
            fold(p(width, 0.0), p(width, SIZE), SIZE * 2.0, 0.0)
        })
        .collect();
    let result = replay(&scenario(folds));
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
    let result = replay(&scenario(vec![Step::Cut {
        paths: vec![Polygon { vertices: star }],
    }]));
    assert!(!covered(&result.unfolded, 50.0, 50.0));
    assert_eq!(result.unfolded.len(), 2);
}

#[test]
fn cutting_everything_away_leaves_nothing() {
    let result = replay(&scenario(vec![rect(-10.0, -10.0, 200.0, 200.0)]));
    assert!(result.layers.is_empty());
    assert!(result.unfolded.is_empty());
}
