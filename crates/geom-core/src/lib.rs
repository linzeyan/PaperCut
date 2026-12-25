mod paper;
mod replay;
mod ring;

use std::cell::RefCell;

use replay::Desk;
use serde::{Deserialize, Serialize};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

#[derive(Clone, Debug, Deserialize, PartialEq)]
pub struct Polygon {
    pub vertices: Vec<Point>,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
pub struct Line {
    pub p1: Point,
    pub p2: Point,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Side {
    Positive,
    Negative,
}

#[derive(Clone, Debug, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum Step {
    Fold { line: Line, side: Side },
    Cut { paths: Vec<Polygon> },
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
pub struct PaperSize {
    pub width: f64,
    pub height: f64,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SkipReason {
    Misses,
    TooThick,
}

#[derive(Clone, Copy, Debug, Serialize, PartialEq, Eq)]
pub struct Skipped {
    pub index: usize,
    pub reason: SkipReason,
}

pub const MAX_LAYERS: usize = 128;

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Layer {
    pub path: String,
    pub back: bool,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Replay {
    pub layers: Vec<Layer>,
    pub hull: Vec<Point>,
    pub unfolded: String,
    pub skipped: Vec<Skipped>,
}

pub fn replay(paper: PaperSize, keep: usize, steps: &[Step]) -> Replay {
    thread_local! {
        static DESK: RefCell<Desk> = RefCell::default();
    }
    DESK.with_borrow_mut(|desk| {
        let skipped = desk.run(paper, keep, steps);
        let stack = desk.stack();
        let rings = stack.iter().flat_map(|sheet| sheet.rings.iter());
        let edges = rings.filter(|ring| ring.flat.outer);
        let hull = paper::hull(edges.map(|ring| &ring.points));
        let layers = replay::visible(stack)
            .iter()
            .map(|sheet| Layer {
                path: sheet.rings.iter().map(|ring| ring.path()).collect(),
                back: sheet.back(),
            })
            .collect();
        let unfolded = desk.unfolded();
        let inside = unfolded.inside.iter().map(|flat| flat.path());
        Replay {
            layers,
            hull,
            unfolded: paper::path_data(&unfolded.outline) + &inside.collect::<String>(),
            skipped,
        }
    })
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen(js_name = replay)]
pub fn wasm_replay(paper: JsValue, keep: usize, steps: JsValue) -> Result<JsValue, JsError> {
    let paper = serde_wasm_bindgen::from_value(paper)?;
    let steps: Vec<Step> = serde_wasm_bindgen::from_value(steps)?;
    Ok(serde_wasm_bindgen::to_value(&replay(paper, keep, &steps))?)
}
