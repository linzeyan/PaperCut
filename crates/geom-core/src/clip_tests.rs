use super::*;

fn rect(x: i64, y: i64, w: i64, h: i64) -> PolygonI {
    PolygonI {
        vertices: vec![
            crate::PointI { x, y },
            crate::PointI { x: x + w, y },
            crate::PointI { x: x + w, y: y + h },
            crate::PointI { x, y: y + h },
        ],
    }
}

#[test]
fn difference_returns_subject_when_no_clip() {
    let subject = vec![rect(0, 0, 100, 100)];
    let result = polygon_difference(&subject, &[]);
    assert_eq!(result, subject);
}

#[test]
fn difference_removes_overlapping_area() {
    let subject = vec![rect(0, 0, 100, 100)];
    let clip = vec![rect(40, 0, 60, 100)];
    let result = polygon_difference(&subject, &clip);
    assert!(!result.is_empty());
    let total_abs_area: i64 = result.iter().map(|poly| poly.area2().abs()).sum();
    assert!(total_abs_area < subject[0].area2().abs());
}

#[test]
fn intersection_with_empty_clip_returns_empty() {
    let result = polygon_intersection(&[rect(0, 0, 10, 10)], &[]);
    assert!(result.is_empty());
}

#[test]
fn intersection_keeps_overlap() {
    let a = vec![rect(0, 0, 100, 100)];
    let b = vec![rect(50, 0, 100, 100)];
    let result = polygon_intersection(&a, &b);
    assert!(!result.is_empty());
    let total_abs_area: i64 = result.iter().map(|poly| poly.area2().abs()).sum();
    assert!(total_abs_area > 0);
    assert!(total_abs_area < a[0].area2().abs());
}

#[test]
fn simplify_polygon_returns_valid_polygon() {
    let poly = PolygonI {
        vertices: vec![
            crate::PointI { x: 0, y: 0 },
            crate::PointI { x: 10, y: 0 },
            crate::PointI { x: 20, y: 0 },
            crate::PointI { x: 20, y: 10 },
            crate::PointI { x: 0, y: 10 },
        ],
    };
    let simplified = simplify_polygon(&poly, 1);
    assert!(simplified.vertices.len() >= 3);
    assert_ne!(simplified.area2(), 0);
}

#[test]
fn simplify_handles_empty_polygon_input() {
    let empty = PolygonI { vertices: vec![] };
    let simplified = simplify_polygon(&empty, 1);
    assert!(simplified.vertices.is_empty());
}

#[test]
fn to_path64_closes_open_polygon() {
    let poly = rect(0, 0, 10, 10);
    let path = to_path64(&poly);
    assert_eq!(path.first(), path.last());
    assert_eq!(path.len(), poly.vertices.len() + 1);
}

#[test]
fn to_path64_keeps_already_closed_polygon() {
    let mut poly = rect(0, 0, 10, 10);
    poly.vertices.push(poly.vertices[0]);
    let path = to_path64(&poly);
    assert_eq!(path.first(), path.last());
    assert_eq!(path.len(), poly.vertices.len());
}
