mod paper;
mod replay;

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

#[derive(Clone, Debug, Deserialize, PartialEq)]
pub struct Scenario {
    pub paper: PaperSize,
    pub steps: Vec<Step>,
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

pub fn replay(scenario: &Scenario) -> Replay {
    thread_local! {
        static DESK: RefCell<Desk> = RefCell::default();
    }
    DESK.with_borrow_mut(|desk| {
        let (stack, skipped) = desk.run(scenario);
        Replay {
            layers: stack
                .iter()
                .map(|sheet| Layer {
                    path: paper::path_data(&sheet.region),
                    back: sheet.back(),
                })
                .collect(),
            hull: paper::hull(stack.iter().map(|sheet| &sheet.region)),
            unfolded: paper::path_data(&replay::unfold(stack)),
            skipped,
        }
    })
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen(js_name = replay)]
pub fn wasm_replay(scenario: JsValue) -> Result<JsValue, JsError> {
    let scenario: Scenario = serde_wasm_bindgen::from_value(scenario)?;
    Ok(serde_wasm_bindgen::to_value(&replay(&scenario))?)
}
