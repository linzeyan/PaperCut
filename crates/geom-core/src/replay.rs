use crate::clip;
use crate::error::{CoreError, ErrorCode};
use crate::fold;
use crate::{
    CutStepI, FoldStepI, LayerPiece, ReplayOptions, ReplayResultI, ScenarioI, State, StepI,
    StepPreviewResultI,
};

pub fn replay_steps(
    paper: &crate::PolygonI,
    steps: &[StepI],
    opts: &ReplayOptions,
) -> Result<State, CoreError> {
    let mut pieces = vec![LayerPiece {
        polygon: paper.clone(),
        transforms: vec![],
        transform_depth: 0,
    }];

    for step in steps {
        match step {
            StepI::Fold(fold_step) => {
                pieces = apply_fold(&pieces, fold_step);
            }
            StepI::Cut(cut_step) => {
                pieces = apply_cut(&pieces, cut_step, opts)?;
            }
        }
    }

    Ok(State { pieces })
}

pub fn unfold_pieces_to_world(state: &State) -> Vec<crate::PolygonI> {
    state
        .pieces
        .iter()
        .map(|piece| {
            // Reverse each fold in reverse order to map back to original paper space.
            let mut poly = piece.polygon.clone();
            for fold_line in piece.transforms.iter().rev() {
                poly.vertices = poly
                    .vertices
                    .iter()
                    .map(|p| crate::fold::mirror_point_across_line(*p, fold_line))
                    .collect();
            }
            poly
        })
        .collect()
}

pub fn replay_scenario(
    input: &ScenarioI,
    opts: &ReplayOptions,
) -> Result<ReplayResultI, CoreError> {
    crate::validate_scenario(input)?;

    let state = replay_steps_validated(&input.paper, &input.steps, opts);
    let folded_silhouette: Vec<crate::PolygonI> =
        state.pieces.iter().map(|p| p.polygon.clone()).collect();
    let unfolded_result = unfold_pieces_to_world(&state);

    Ok(ReplayResultI {
        folded_silhouette,
        unfolded_result,
        piece_count: state.pieces.len(),
    })
}

pub fn preview_after_fold(
    base: &ScenarioI,
    new_fold: &FoldStepI,
    opts: &ReplayOptions,
) -> Result<StepPreviewResultI, CoreError> {
    let mut scenario = base.clone();
    scenario.steps.push(StepI::Fold(new_fold.clone()));
    let replayed = replay_scenario(&scenario, opts)?;

    Ok(StepPreviewResultI {
        folded_silhouette: replayed.folded_silhouette,
    })
}

pub fn apply_cut_on_current_folded(
    folded_silhouette: &[crate::PolygonI],
    cut: &CutStepI,
    opts: &ReplayOptions,
) -> Result<Vec<crate::PolygonI>, CoreError> {
    let mut simplified_paths = Vec::with_capacity(cut.paths.len());

    for path in &cut.paths {
        let simplified = clip::simplify_polygon(path, opts.simplify_epsilon);

        if simplified.vertices.len() < 3 || simplified.area2() == 0 {
            return Err(CoreError::new(
                ErrorCode::DegeneratePolygon,
                "Cut path must contain at least 3 non-collinear points",
                None,
            ));
        }

        simplified_paths.push(simplified);
    }

    Ok(clip::polygon_difference(
        folded_silhouette,
        &simplified_paths,
    ))
}

fn apply_fold(pieces: &[LayerPiece], fold_step: &FoldStepI) -> Vec<LayerPiece> {
    pieces
        .iter()
        .flat_map(|piece| fold::fold_piece(piece, &fold_step.line, fold_step.side))
        .collect()
}

fn apply_cut(
    pieces: &[LayerPiece],
    cut_step: &CutStepI,
    opts: &ReplayOptions,
) -> Result<Vec<LayerPiece>, CoreError> {
    // Validate cut paths once up front
    let mut simplified_paths = Vec::with_capacity(cut_step.paths.len());
    for path in &cut_step.paths {
        let simplified = clip::simplify_polygon(path, opts.simplify_epsilon);
        if simplified.vertices.len() < 3 || simplified.area2() == 0 {
            return Err(crate::error::CoreError::new(
                crate::error::ErrorCode::DegeneratePolygon,
                "Cut path must contain at least 3 non-collinear points",
                None,
            ));
        }
        simplified_paths.push(simplified);
    }

    // Cut each piece individually so transform history is preserved per-piece.
    // Geometrically equivalent to cutting all at once since cut paths are subtracted from each region.
    let mut result = Vec::new();
    for piece in pieces {
        let remaining =
            clip::polygon_difference(std::slice::from_ref(&piece.polygon), &simplified_paths);
        for polygon in remaining {
            result.push(LayerPiece {
                polygon,
                transforms: piece.transforms.clone(),
                transform_depth: piece.transform_depth,
            });
        }
    }
    Ok(result)
}

fn replay_steps_validated(paper: &crate::PolygonI, steps: &[StepI], opts: &ReplayOptions) -> State {
    let mut pieces = vec![LayerPiece {
        polygon: paper.clone(),
        transforms: vec![],
        transform_depth: 0,
    }];

    for step in steps {
        match step {
            StepI::Fold(fold_step) => {
                pieces = apply_fold(&pieces, fold_step);
            }
            StepI::Cut(cut_step) => {
                pieces = apply_cut_validated(&pieces, cut_step, opts);
            }
        }
    }

    State { pieces }
}

fn apply_cut_validated(
    pieces: &[LayerPiece],
    cut_step: &CutStepI,
    opts: &ReplayOptions,
) -> Vec<LayerPiece> {
    let simplified_paths: Vec<crate::PolygonI> = cut_step
        .paths
        .iter()
        .map(|path| {
            let simplified = clip::simplify_polygon(path, opts.simplify_epsilon);
            if simplified.vertices.len() >= 3 && simplified.area2() != 0 {
                simplified
            } else {
                path.clone()
            }
        })
        .collect();

    // Cut each piece individually to preserve transform history.
    pieces
        .iter()
        .flat_map(|piece| {
            clip::polygon_difference(std::slice::from_ref(&piece.polygon), &simplified_paths)
                .into_iter()
                .map(|polygon| LayerPiece {
                    polygon,
                    transforms: piece.transforms.clone(),
                    transform_depth: piece.transform_depth,
                })
        })
        .collect()
}

#[cfg(test)]
#[path = "replay_tests.rs"]
mod tests;
