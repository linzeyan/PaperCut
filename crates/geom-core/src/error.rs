use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    InvalidFoldLine,
    CutSelfIntersection,
    DegeneratePolygon,
    NumericOverflow,
    InternalGeometryError,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CoreError {
    pub code: ErrorCode,
    pub message: String,
    pub step_index: Option<usize>,
}

impl CoreError {
    pub fn new(code: ErrorCode, message: impl Into<String>, step_index: Option<usize>) -> Self {
        Self {
            code,
            message: message.into(),
            step_index,
        }
    }

    pub fn internal(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::InternalGeometryError, message, None)
    }
}

#[cfg(test)]
#[path = "error_tests.rs"]
mod tests;
