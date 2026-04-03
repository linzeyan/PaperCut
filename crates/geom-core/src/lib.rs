mod clip;
mod error;
mod fold;
mod replay;

pub use clip::{polygon_difference, polygon_intersection, simplify_polygon};
pub use error::{CoreError, ErrorCode};
pub use fold::{SplitResult, mirror_point_across_line, split_polygon_by_line};
pub use replay::{apply_cut_on_current_folded, preview_after_fold, replay_scenario, replay_steps};

use serde::{Deserialize, Serialize};
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

pub type Int = i64;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct PointI {
    pub x: Int,
    pub y: Int,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct PolygonI {
    pub vertices: Vec<PointI>,
}

impl PolygonI {
    pub fn area2(&self) -> i64 {
        let n = self.vertices.len();
        if n < 3 {
            return 0;
        }

        let mut sum = 0i64;
        for i in 0..n {
            let p1 = self.vertices[i];
            let p2 = self.vertices[(i + 1) % n];
            sum += p1.x * p2.y - p2.x * p1.y;
        }
        sum
    }

    pub fn centroid(&self) -> PointI {
        if self.vertices.is_empty() {
            return PointI { x: 0, y: 0 };
        }

        let (sum_x, sum_y) = self.vertices.iter().fold((0i128, 0i128), |(sx, sy), p| {
            (sx + p.x as i128, sy + p.y as i128)
        });

        let n = self.vertices.len() as i128;
        PointI {
            x: (sum_x / n) as i64,
            y: (sum_y / n) as i64,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct FoldLineI {
    pub p1: PointI,
    pub p2: PointI,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum FoldSide {
    Positive,
    Negative,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum FoldKind {
    Mountain,
    Valley,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct FoldStepI {
    pub line: FoldLineI,
    pub side: FoldSide,
    pub kind: FoldKind,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct CutStepI {
    pub paths: Vec<PolygonI>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type")]
pub enum StepI {
    #[serde(rename = "fold")]
    Fold(FoldStepI),
    #[serde(rename = "cut")]
    Cut(CutStepI),
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScenarioI {
    pub version: u32,
    pub paper: PolygonI,
    pub steps: Vec<StepI>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReplayOptions {
    pub int_scale: i64,
    pub simplify_epsilon: i64,
}

impl Default for ReplayOptions {
    fn default() -> Self {
        Self {
            int_scale: 1000,
            simplify_epsilon: 2,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReplayResultI {
    pub folded_silhouette: Vec<PolygonI>,
    pub unfolded_result: Vec<PolygonI>,
    pub piece_count: usize,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct StepPreviewResultI {
    pub folded_silhouette: Vec<PolygonI>,
}

#[derive(Clone, Debug)]
pub struct LayerPiece {
    pub polygon: PolygonI,
    /// Fold lines applied to this piece (outermost first); reversed to unfold back to world space.
    pub transforms: Vec<FoldLineI>,
    pub transform_depth: usize,
}

#[derive(Clone, Debug)]
pub struct State {
    pub pieces: Vec<LayerPiece>,
}

pub fn validate_scenario(input: &ScenarioI) -> Result<(), CoreError> {
    if input.version != 1 {
        return Err(CoreError::new(
            ErrorCode::InternalGeometryError,
            "Only version=1 scenario is supported",
            None,
        ));
    }

    validate_polygon(&input.paper, ErrorCode::DegeneratePolygon, None)?;

    for (idx, step) in input.steps.iter().enumerate() {
        match step {
            StepI::Fold(fold) => validate_fold_step(fold, idx)?,
            StepI::Cut(cut) => {
                for path in &cut.paths {
                    validate_polygon(path, ErrorCode::DegeneratePolygon, Some(idx))?;
                }
            }
        }
    }

    Ok(())
}

fn validate_fold_step(step: &FoldStepI, idx: usize) -> Result<(), CoreError> {
    if step.line.p1 == step.line.p2 {
        return Err(CoreError::new(
            ErrorCode::InvalidFoldLine,
            "Fold line points must not be identical",
            Some(idx),
        ));
    }
    Ok(())
}

fn validate_polygon(
    poly: &PolygonI,
    code: ErrorCode,
    step_index: Option<usize>,
) -> Result<(), CoreError> {
    if poly.vertices.len() < 3 || poly.area2() == 0 {
        return Err(CoreError::new(
            code,
            "Polygon must contain at least 3 non-collinear points",
            step_index,
        ));
    }
    Ok(())
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub fn wasm_validate_scenario(input: JsValue) -> Result<(), JsValue> {
    let scenario: ScenarioI = decode(input)?;
    validate_scenario(&scenario).map_err(encode_error)
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub fn wasm_replay_scenario(input: JsValue, opts: JsValue) -> Result<JsValue, JsValue> {
    let scenario: ScenarioI = decode(input)?;
    let options: ReplayOptions = decode_or_default(opts)?;
    replay::replay_scenario(&scenario, &options)
        .and_then(encode)
        .map_err(encode_error)
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen]
pub fn wasm_preview_after_fold(
    base: JsValue,
    fold: JsValue,
    opts: JsValue,
) -> Result<JsValue, JsValue> {
    let scenario: ScenarioI = decode(base)?;
    let fold_step: FoldStepI = decode(fold)?;
    let options: ReplayOptions = decode_or_default(opts)?;
    replay::preview_after_fold(&scenario, &fold_step, &options)
        .and_then(encode)
        .map_err(encode_error)
}

#[cfg(target_arch = "wasm32")]
fn decode<T>(input: JsValue) -> Result<T, JsValue>
where
    T: for<'de> Deserialize<'de>,
{
    serde_wasm_bindgen::from_value(input)
        .map_err(|err| JsValue::from_str(&format!("Decode error: {err}")))
}

#[cfg(target_arch = "wasm32")]
fn decode_or_default<T>(input: JsValue) -> Result<T, JsValue>
where
    T: for<'de> Deserialize<'de> + Default,
{
    if input.is_undefined() || input.is_null() {
        return Ok(T::default());
    }
    decode(input)
}

#[cfg(target_arch = "wasm32")]
fn encode<T>(value: T) -> Result<JsValue, CoreError>
where
    T: Serialize,
{
    serde_wasm_bindgen::to_value(&value)
        .map_err(|err| CoreError::internal(format!("Encode error: {err}")))
}

#[cfg(target_arch = "wasm32")]
fn encode_error(err: CoreError) -> JsValue {
    serde_wasm_bindgen::to_value(&err)
        .unwrap_or_else(|_| JsValue::from_str("Failed to serialize CoreError"))
}

#[cfg(test)]
#[path = "lib_tests.rs"]
mod tests;
