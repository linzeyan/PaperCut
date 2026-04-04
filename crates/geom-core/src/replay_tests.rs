use super::*;
use crate::{FoldKind, FoldLineI, FoldSide, PointI, PolygonI};

fn square(size: i64) -> PolygonI {
    PolygonI {
        vertices: vec![
            PointI { x: 0, y: 0 },
            PointI { x: size, y: 0 },
            PointI { x: size, y: size },
            PointI { x: 0, y: size },
        ],
    }
}

#[test]
fn apply_cut_on_current_folded_removes_area() {
    // Cut that covers the entire paper → result is empty
    let cut = CutStepI {
        paths: vec![PolygonI {
            vertices: vec![
                PointI { x: -10, y: -10 },
                PointI { x: 110, y: -10 },
                PointI { x: 110, y: 110 },
                PointI { x: -10, y: 110 },
            ],
        }],
    };
    let result = apply_cut_on_current_folded(&[square(100)], &cut, &ReplayOptions::default())
        .expect("valid cut should succeed");
    assert!(result.is_empty());
}

#[test]
fn rejects_degenerate_cut_path() {
    let cut = CutStepI {
        paths: vec![PolygonI {
            vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 10, y: 0 }],
        }],
    };
    let err = apply_cut_on_current_folded(&[square(100)], &cut, &ReplayOptions::default())
        .expect_err("should reject degenerate cut path");
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
}

#[test]
fn preview_after_fold_replays_with_one_extra_step() {
    let base = ScenarioI {
        version: 1,
        paper: square(100),
        steps: vec![],
    };
    let fold = FoldStepI {
        line: FoldLineI {
            p1: PointI { x: 50, y: -10 },
            p2: PointI { x: 50, y: 120 },
        },
        side: FoldSide::Positive,
        kind: FoldKind::Valley,
    };

    let preview =
        preview_after_fold(&base, &fold, &ReplayOptions::default()).expect("preview should pass");
    assert!(!preview.folded_silhouette.is_empty());
}

#[test]
fn replay_steps_applies_cut_and_fold() {
    let scenario = ScenarioI {
        version: 1,
        paper: square(100),
        steps: vec![
            StepI::Fold(FoldStepI {
                line: FoldLineI {
                    p1: PointI { x: 50, y: -10 },
                    p2: PointI { x: 50, y: 120 },
                },
                side: FoldSide::Positive,
                kind: FoldKind::Mountain,
            }),
            StepI::Cut(CutStepI {
                paths: vec![PolygonI {
                    vertices: vec![
                        PointI { x: 200, y: 200 },
                        PointI { x: 220, y: 200 },
                        PointI { x: 220, y: 220 },
                        PointI { x: 200, y: 220 },
                    ],
                }],
            }),
        ],
    };

    let replayed =
        replay_scenario(&scenario, &ReplayOptions::default()).expect("replay should pass");
    assert_eq!(replayed.folded_silhouette.len(), replayed.piece_count);
    assert_eq!(replayed.unfolded_result.len(), replayed.piece_count);
}

#[test]
fn replay_steps_succeeds_for_fold_path() {
    let state = replay_steps(
        &square(100),
        &[StepI::Fold(FoldStepI {
            line: FoldLineI {
                p1: PointI { x: 50, y: -10 },
                p2: PointI { x: 50, y: 120 },
            },
            side: FoldSide::Positive,
            kind: FoldKind::Valley,
        })],
        &ReplayOptions::default(),
    )
    .expect("replay_steps fold path should pass");
    assert!(!state.pieces.is_empty());
}

#[test]
fn replay_steps_succeeds_for_cut_path() {
    let state = replay_steps(
        &square(100),
        &[StepI::Cut(CutStepI {
            paths: vec![PolygonI {
                vertices: vec![
                    PointI { x: 200, y: 200 },
                    PointI { x: 220, y: 200 },
                    PointI { x: 220, y: 220 },
                    PointI { x: 200, y: 220 },
                ],
            }],
        })],
        &ReplayOptions::default(),
    )
    .expect("replay_steps cut path should pass");
    assert!(!state.pieces.is_empty());
}

#[test]
fn apply_cut_preserves_transform_depth() {
    let pieces = vec![LayerPiece {
        transforms: vec![],
        polygon: square(50),
        transform_depth: 9,
    }];
    let cut = CutStepI {
        paths: vec![PolygonI {
            vertices: vec![
                PointI { x: 100, y: 100 },
                PointI { x: 120, y: 100 },
                PointI { x: 120, y: 120 },
                PointI { x: 100, y: 120 },
            ],
        }],
    };
    let result = apply_cut(&pieces, &cut, &ReplayOptions::default()).expect("cut should pass");
    assert_eq!(result.len(), 1);
    // transform_depth is preserved through cuts so unfolding works correctly
    assert_eq!(result[0].transform_depth, 9);
}

#[test]
fn replay_steps_returns_error_on_degenerate_cut() {
    let result = replay_steps(
        &square(100),
        &[StepI::Cut(CutStepI {
            paths: vec![PolygonI {
                vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 1, y: 1 }],
            }],
        })],
        &ReplayOptions::default(),
    );
    let err = result.expect_err("replay_steps should reject degenerate cut");
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
}

#[test]
fn replay_scenario_returns_validation_error() {
    let scenario = ScenarioI {
        version: 2,
        paper: square(100),
        steps: vec![],
    };
    let err = replay_scenario(&scenario, &ReplayOptions::default())
        .expect_err("invalid version should fail validation");
    assert_eq!(err.code, ErrorCode::InternalGeometryError);
}

#[test]
fn preview_after_fold_returns_error_for_invalid_fold_line() {
    let base = ScenarioI {
        version: 1,
        paper: square(100),
        steps: vec![],
    };
    let invalid_fold = FoldStepI {
        line: FoldLineI {
            p1: PointI { x: 10, y: 10 },
            p2: PointI { x: 10, y: 10 },
        },
        side: FoldSide::Positive,
        kind: FoldKind::Valley,
    };

    let err = preview_after_fold(&base, &invalid_fold, &ReplayOptions::default())
        .expect_err("preview should fail for invalid fold line");
    assert_eq!(err.code, ErrorCode::InvalidFoldLine);
}

#[test]
fn apply_cut_propagates_error_from_invalid_path() {
    let pieces = vec![LayerPiece {
        transforms: vec![],
        polygon: square(50),
        transform_depth: 1,
    }];
    let cut = CutStepI {
        paths: vec![PolygonI {
            vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 1, y: 1 }],
        }],
    };

    let err = apply_cut(&pieces, &cut, &ReplayOptions::default())
        .expect_err("apply_cut should reject degenerate path");
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
}

#[test]
fn apply_cut_validated_preserves_transform_depth() {
    let pieces = vec![LayerPiece {
        transforms: vec![],
        polygon: square(60),
        transform_depth: 7,
    }];
    let cut = CutStepI { paths: vec![] };
    let result = apply_cut_validated(&pieces, &cut, &ReplayOptions::default());
    assert_eq!(result.len(), 1);
    // transform_depth is preserved through cuts so unfolding works correctly
    assert_eq!(result[0].transform_depth, 7);
}

#[test]
fn apply_cut_validated_fallbacks_to_original_path_when_simplified_is_invalid() {
    let pieces = vec![LayerPiece {
        transforms: vec![],
        polygon: square(60),
        transform_depth: 2,
    }];
    let cut = CutStepI {
        paths: vec![PolygonI {
            vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 1, y: 1 }],
        }],
    };

    let result = apply_cut_validated(&pieces, &cut, &ReplayOptions::default());
    assert!(!result.is_empty());
}
