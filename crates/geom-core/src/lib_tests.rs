use super::*;

#[test]
fn validates_fold_line_points_must_differ() {
    let scenario = ScenarioI {
        version: 1,
        paper: PolygonI {
            vertices: vec![
                PointI { x: 0, y: 0 },
                PointI { x: 10, y: 0 },
                PointI { x: 10, y: 10 },
            ],
        },
        steps: vec![StepI::Fold(FoldStepI {
            line: FoldLineI {
                p1: PointI { x: 1, y: 1 },
                p2: PointI { x: 1, y: 1 },
            },
            side: FoldSide::Positive,
            kind: FoldKind::Valley,
        })],
    };

    let err = validate_scenario(&scenario).expect_err("should fail");
    assert_eq!(err.code, ErrorCode::InvalidFoldLine);
}

#[test]
fn replay_returns_unfolded_result() {
    let scenario = ScenarioI {
        version: 1,
        paper: PolygonI {
            vertices: vec![
                PointI { x: 0, y: 0 },
                PointI { x: 100, y: 0 },
                PointI { x: 100, y: 100 },
                PointI { x: 0, y: 100 },
            ],
        },
        steps: vec![],
    };

    let result = replay::replay_scenario(&scenario, &ReplayOptions::default()).expect("replay ok");
    assert_eq!(result.piece_count, 1);
    assert_eq!(result.folded_silhouette.len(), 1);
    assert_eq!(result.unfolded_result.len(), 1);
}

#[test]
fn area2_and_centroid_handle_empty_polygon() {
    let poly = PolygonI { vertices: vec![] };
    assert_eq!(poly.area2(), 0);
    assert_eq!(poly.centroid(), PointI { x: 0, y: 0 });
}

#[test]
fn centroid_handles_non_empty_polygon() {
    let poly = PolygonI {
        vertices: vec![
            PointI { x: 0, y: 0 },
            PointI { x: 10, y: 0 },
            PointI { x: 10, y: 10 },
            PointI { x: 0, y: 10 },
        ],
    };
    assert_eq!(poly.centroid(), PointI { x: 5, y: 5 });
}

#[test]
fn validate_rejects_wrong_version() {
    let scenario = ScenarioI {
        version: 2,
        paper: PolygonI {
            vertices: vec![
                PointI { x: 0, y: 0 },
                PointI { x: 100, y: 0 },
                PointI { x: 100, y: 100 },
            ],
        },
        steps: vec![],
    };
    let err = validate_scenario(&scenario).expect_err("invalid version should fail");
    assert_eq!(err.code, ErrorCode::InternalGeometryError);
}

#[test]
fn validate_rejects_degenerate_paper_polygon() {
    let scenario = ScenarioI {
        version: 1,
        paper: PolygonI {
            vertices: vec![
                PointI { x: 0, y: 0 },
                PointI { x: 10, y: 0 },
                PointI { x: 20, y: 0 },
            ],
        },
        steps: vec![],
    };
    let err = validate_scenario(&scenario).expect_err("degenerate paper should fail");
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
}

#[test]
fn validate_rejects_degenerate_cut_polygon() {
    let scenario = ScenarioI {
        version: 1,
        paper: PolygonI {
            vertices: vec![
                PointI { x: 0, y: 0 },
                PointI { x: 100, y: 0 },
                PointI { x: 100, y: 100 },
                PointI { x: 0, y: 100 },
            ],
        },
        steps: vec![StepI::Cut(CutStepI {
            paths: vec![PolygonI {
                vertices: vec![
                    PointI { x: 1, y: 1 },
                    PointI { x: 2, y: 2 },
                    PointI { x: 3, y: 3 },
                ],
            }],
        })],
    };
    let err = validate_scenario(&scenario).expect_err("degenerate cut should fail");
    assert_eq!(err.code, ErrorCode::DegeneratePolygon);
    assert_eq!(err.step_index, Some(0));
}

#[test]
fn default_replay_options_are_expected() {
    let opts = ReplayOptions::default();
    assert_eq!(opts.int_scale, 1000);
    assert_eq!(opts.simplify_epsilon, 2);
}
