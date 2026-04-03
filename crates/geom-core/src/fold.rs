use crate::{FoldLineI, FoldSide, Int, LayerPiece, PointI, PolygonI};

#[derive(Debug, Clone)]
pub struct SplitResult {
    pub positive_side: Option<PolygonI>,
    pub negative_side: Option<PolygonI>,
}

pub fn split_polygon_by_line(poly: &PolygonI, line: &FoldLineI) -> SplitResult {
    SplitResult {
        positive_side: clip_half_plane(poly, line, true),
        negative_side: clip_half_plane(poly, line, false),
    }
}

pub fn mirror_point_across_line(p: PointI, line: &FoldLineI) -> PointI {
    let x1 = line.p1.x as f64;
    let y1 = line.p1.y as f64;
    let x2 = line.p2.x as f64;
    let y2 = line.p2.y as f64;

    let px = p.x as f64;
    let py = p.y as f64;

    let dx = x2 - x1;
    let dy = y2 - y1;
    let len2 = dx * dx + dy * dy;
    if len2 == 0.0 {
        return p;
    }

    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    let proj_x = x1 + t * dx;
    let proj_y = y1 + t * dy;

    let rx = 2.0 * proj_x - px;
    let ry = 2.0 * proj_y - py;

    PointI {
        x: rx.round() as Int,
        y: ry.round() as Int,
    }
}

pub fn fold_piece(piece: &LayerPiece, line: &FoldLineI, side: FoldSide) -> Vec<LayerPiece> {
    let split = split_polygon_by_line(&piece.polygon, line);
    let (moving, fixed) = match side {
        FoldSide::Positive => (split.positive_side, split.negative_side),
        FoldSide::Negative => (split.negative_side, split.positive_side),
    };

    let mut out = Vec::new();

    if let Some(fixed_poly) = fixed {
        out.push(LayerPiece {
            polygon: fixed_poly,
            transforms: piece.transforms.clone(),
            transform_depth: piece.transform_depth,
        });
    }

    if let Some(mut moving_poly) = moving {
        moving_poly.vertices = moving_poly
            .vertices
            .iter()
            .map(|p| mirror_point_across_line(*p, line))
            .collect();
        let mut transforms = piece.transforms.clone();
        transforms.push(line.clone());
        out.push(LayerPiece {
            polygon: moving_poly,
            transforms,
            transform_depth: piece.transform_depth + 1,
        });
    }

    if out.is_empty() {
        out.push(piece.clone());
    }

    out
}

fn line_side(line: &FoldLineI, p: PointI) -> i128 {
    let x1 = line.p1.x;
    let y1 = line.p1.y;
    let x2 = line.p2.x;
    let y2 = line.p2.y;

    let dx = (x2 - x1) as i128;
    let dy = (y2 - y1) as i128;
    let px = (p.x - x1) as i128;
    let py = (p.y - y1) as i128;
    dx * py - dy * px
}

fn clip_half_plane(poly: &PolygonI, line: &FoldLineI, keep_positive: bool) -> Option<PolygonI> {
    let input = &poly.vertices;
    if input.len() < 3 {
        return None;
    }

    let mut output: Vec<PointI> = Vec::new();

    for i in 0..input.len() {
        let current = input[i];
        let previous = input[(i + input.len() - 1) % input.len()];

        let curr_inside = is_inside(line, current, keep_positive);
        let prev_inside = is_inside(line, previous, keep_positive);

        if curr_inside && prev_inside {
            push_if_new(&mut output, current);
        } else if prev_inside && !curr_inside {
            let intersection = segment_line_intersection(previous, current, line);
            push_if_new(&mut output, intersection);
        } else if !prev_inside && curr_inside {
            let intersection = segment_line_intersection(previous, current, line);
            push_if_new(&mut output, intersection);
            push_if_new(&mut output, current);
        }
    }

    normalize_polygon(output)
}

fn is_inside(line: &FoldLineI, point: PointI, keep_positive: bool) -> bool {
    let side = line_side(line, point);
    if keep_positive { side >= 0 } else { side <= 0 }
}

fn segment_line_intersection(a: PointI, b: PointI, line: &FoldLineI) -> PointI {
    let ax = a.x as f64;
    let ay = a.y as f64;
    let bx = b.x as f64;
    let by = b.y as f64;

    let sa = line_side(line, a) as f64;
    let sb = line_side(line, b) as f64;
    let denom = sa - sb;
    let t = sa / denom;
    PointI {
        x: (ax + t * (bx - ax)).round() as Int,
        y: (ay + t * (by - ay)).round() as Int,
    }
}

fn push_if_new(vertices: &mut Vec<PointI>, point: PointI) {
    if vertices.last().copied() != Some(point) {
        vertices.push(point);
    }
}

fn normalize_polygon(mut vertices: Vec<PointI>) -> Option<PolygonI> {
    if vertices.len() > 1 && vertices.first() == vertices.last() {
        vertices.pop();
    }

    if vertices.len() < 3 {
        return None;
    }

    let mut area2 = 0i128;
    for i in 0..vertices.len() {
        let p1 = vertices[i];
        let p2 = vertices[(i + 1) % vertices.len()];
        area2 += (p1.x as i128 * p2.y as i128) - (p2.x as i128 * p1.y as i128);
    }

    if area2 == 0 {
        return None;
    }

    Some(PolygonI { vertices })
}

#[cfg(test)]
#[path = "fold_tests.rs"]
mod tests;
