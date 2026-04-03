use super::*;

fn square() -> PolygonI {
    PolygonI {
        vertices: vec![
            PointI { x: 0, y: 0 },
            PointI { x: 10, y: 0 },
            PointI { x: 10, y: 10 },
            PointI { x: 0, y: 10 },
        ],
    }
}

fn vertical_mid_line() -> FoldLineI {
    FoldLineI {
        p1: PointI { x: 5, y: -10 },
        p2: PointI { x: 5, y: 20 },
    }
}

#[test]
fn mirrors_point_across_vertical_line() {
    let mirrored = mirror_point_across_line(PointI { x: 2, y: 4 }, &vertical_mid_line());
    assert_eq!(mirrored, PointI { x: 8, y: 4 });
}

#[test]
fn splits_polygon_into_two_halves() {
    let split = split_polygon_by_line(&square(), &vertical_mid_line());
    assert!(split.positive_side.is_some());
    assert!(split.negative_side.is_some());
    assert_ne!(split.positive_side.as_ref().expect("positive").area2(), 0);
    assert_ne!(split.negative_side.as_ref().expect("negative").area2(), 0);
}

#[test]
fn folds_piece_and_preserves_one_side() {
    let piece = LayerPiece {
        transforms: vec![],
        polygon: square(),
        transform_depth: 0,
    };
    let result = fold_piece(&piece, &vertical_mid_line(), FoldSide::Positive);
    assert_eq!(result.len(), 2);
    assert!(result.iter().any(|p| p.transform_depth == 0));
    assert!(result.iter().any(|p| p.transform_depth == 1));
}

#[test]
fn mirror_with_zero_length_line_returns_original_point() {
    let line = FoldLineI {
        p1: PointI { x: 3, y: 3 },
        p2: PointI { x: 3, y: 3 },
    };
    let p = PointI { x: 8, y: 9 };
    assert_eq!(mirror_point_across_line(p, &line), p);
}

#[test]
fn fold_piece_negative_branch_is_covered() {
    let piece = LayerPiece {
        transforms: vec![],
        polygon: square(),
        transform_depth: 1,
    };
    let result = fold_piece(&piece, &vertical_mid_line(), FoldSide::Negative);
    assert!(!result.is_empty());
}

#[test]
fn split_polygon_handles_tiny_and_collinear_cases() {
    let tiny = PolygonI {
        vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 1, y: 1 }],
    };
    let split_tiny = split_polygon_by_line(&tiny, &vertical_mid_line());
    assert!(split_tiny.positive_side.is_none());
    assert!(split_tiny.negative_side.is_none());

    let collinear = PolygonI {
        vertices: vec![
            PointI { x: 0, y: 0 },
            PointI { x: 1, y: 0 },
            PointI { x: 2, y: 0 },
        ],
    };
    let split_collinear = split_polygon_by_line(
        &collinear,
        &FoldLineI {
            p1: PointI { x: 0, y: 0 },
            p2: PointI { x: 2, y: 0 },
        },
    );
    assert!(split_collinear.positive_side.is_none());
    assert!(split_collinear.negative_side.is_none());
}

#[test]
fn fold_piece_can_return_original_when_no_side_generated() {
    let degenerate = LayerPiece {
        transforms: vec![],
        polygon: PolygonI {
            vertices: vec![PointI { x: 0, y: 0 }, PointI { x: 1, y: 1 }],
        },
        transform_depth: 0,
    };
    let result = fold_piece(&degenerate, &vertical_mid_line(), FoldSide::Positive);
    assert_eq!(result.len(), 1);
    assert_eq!(result[0].polygon.vertices.len(), 2);
}

#[test]
fn split_on_parallel_edge_covers_no_intersection_branch() {
    let poly = PolygonI {
        vertices: vec![
            PointI { x: 0, y: 0 },
            PointI { x: 10, y: 0 },
            PointI { x: 10, y: 10 },
            PointI { x: 0, y: 10 },
        ],
    };
    let line = FoldLineI {
        p1: PointI { x: 0, y: 10 },
        p2: PointI { x: 10, y: 10 },
    };
    let split = split_polygon_by_line(&poly, &line);
    assert!(split.positive_side.is_some() || split.negative_side.is_some());
}

#[test]
fn split_polygon_crossing_line_generates_intersections() {
    let poly = PolygonI {
        vertices: vec![
            PointI { x: -4, y: -3 },
            PointI { x: 4, y: -3 },
            PointI { x: 4, y: 3 },
            PointI { x: -4, y: 3 },
        ],
    };
    let line = FoldLineI {
        p1: PointI { x: 0, y: -10 },
        p2: PointI { x: 0, y: 10 },
    };

    let split = split_polygon_by_line(&poly, &line);
    let positive = split.positive_side.expect("positive side should exist");
    let negative = split.negative_side.expect("negative side should exist");

    assert!(positive.vertices.iter().any(|p| p.x == 0));
    assert!(negative.vertices.iter().any(|p| p.x == 0));
}
