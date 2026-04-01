use crate::PolygonI;
use clipper2_rust::{
    FillRule, Path64, Paths64, Point64, difference_64, intersect_64, simplify_path,
};

pub fn polygon_difference(subject: &[PolygonI], clip: &[PolygonI]) -> Vec<PolygonI> {
    if clip.is_empty() {
        return subject.to_vec();
    }

    let subject_paths = to_paths64(subject);
    let clip_paths = to_paths64(clip);
    let result = difference_64(&subject_paths, &clip_paths, FillRule::NonZero);
    from_paths64(result)
}

pub fn polygon_intersection(a: &[PolygonI], b: &[PolygonI]) -> Vec<PolygonI> {
    if b.is_empty() {
        return Vec::new();
    }

    let a_paths = to_paths64(a);
    let b_paths = to_paths64(b);
    let result = intersect_64(&a_paths, &b_paths, FillRule::NonZero);
    from_paths64(result)
}

pub fn simplify_polygon(poly: &PolygonI, epsilon: i64) -> PolygonI {
    let path = to_path64(poly);
    let simplified = simplify_path(&path, epsilon.max(1) as f64, true);
    let result = from_path64(simplified);
    if result.vertices.len() >= 3 && result.area2() != 0 {
        result
    } else {
        poly.clone()
    }
}

fn to_paths64(polys: &[PolygonI]) -> Paths64 {
    polys.iter().map(to_path64).collect()
}

fn to_path64(poly: &PolygonI) -> Path64 {
    let mut path: Path64 = poly
        .vertices
        .iter()
        .map(|point| Point64::new(point.x, point.y))
        .collect();

    if let Some(first) = path.first().copied()
        && path.last().copied() != Some(first)
    {
        path.push(first);
    }

    path
}

fn from_paths64(paths: Paths64) -> Vec<PolygonI> {
    paths
        .into_iter()
        .map(from_path64)
        .filter(|poly| poly.vertices.len() >= 3 && poly.area2() != 0)
        .collect()
}

fn from_path64(path: Path64) -> PolygonI {
    let mut vertices: Vec<crate::PointI> = path
        .into_iter()
        .map(|point| crate::PointI {
            x: point.x,
            y: point.y,
        })
        .collect();

    if vertices.len() > 1 && vertices.first() == vertices.last() {
        vertices.pop();
    }

    PolygonI { vertices }
}

#[cfg(test)]
#[path = "clip_tests.rs"]
mod tests;
