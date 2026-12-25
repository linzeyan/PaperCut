use std::fmt::Write;

use clipper2_rust::{
    EndType, FillRule, JoinType, Path64, Paths64, Point64, area, difference_64, inflate_paths_64,
    intersect_64, simplify_paths, union_subjects_64,
};

use crate::{Line, Point, Polygon, Side};

const SCALE: f64 = 1000.0;

const SEAM: f64 = 10.0;

pub type Region = Paths64;

#[derive(Clone, Copy)]
pub struct Crease {
    line: Line,
    side: Side,
}

impl Crease {
    pub fn new(line: Line, side: Side) -> Option<Self> {
        let length = (line.p2.x - line.p1.x).hypot(line.p2.y - line.p1.y);
        (length * SCALE >= 1.0).then_some(Self { line, side })
    }

    pub fn split(&self, region: &Region) -> (Region, Region) {
        let half = |moving| {
            let mut part = intersect_64(region, &self.half_plane(moving), FillRule::EvenOdd);
            part.retain(|ring| !is_sliver(ring));
            part
        };
        (half(false), half(true))
    }

    pub fn mirror(&self, region: &Region) -> Region {
        let Line { p1, p2 } = self.line;
        let (ox, oy) = (p1.x * SCALE, p1.y * SCALE);
        let (dx, dy) = (p2.x - p1.x, p2.y - p1.y);
        let length2 = dx * dx + dy * dy;
        region
            .iter()
            .map(|ring| {
                ring.iter()
                    .rev()
                    .map(|p| {
                        let (x, y) = (p.x as f64, p.y as f64);
                        let t = ((x - ox) * dx + (y - oy) * dy) / length2;
                        point64(2.0 * (ox + t * dx) - x, 2.0 * (oy + t * dy) - y)
                    })
                    .collect()
            })
            .collect()
    }

    fn half_plane(&self, moving: bool) -> Region {
        const REACH: f64 = 1e8;
        let Line { p1, p2 } = self.line;
        let (dx, dy) = (p2.x - p1.x, p2.y - p1.y);
        let length = dx.hypot(dy);
        let (ux, uy) = (dx / length * REACH, dy / length * REACH);
        let sign = if (self.side == Side::Positive) == moving {
            1.0
        } else {
            -1.0
        };
        let (nx, ny) = (-uy * sign, ux * sign);
        let (cx, cy) = (p1.x * SCALE, p1.y * SCALE);
        vec![vec![
            point64(cx - ux, cy - uy),
            point64(cx + ux, cy + uy),
            point64(cx + ux + nx, cy + uy + ny),
            point64(cx - ux + nx, cy - uy + ny),
        ]]
    }
}

pub fn from_polygons(polygons: &[Polygon]) -> Region {
    polygons
        .iter()
        .map(|polygon| {
            polygon
                .vertices
                .iter()
                .map(|p| point64(p.x * SCALE, p.y * SCALE))
                .collect()
        })
        .collect()
}

pub fn path_data(region: &Region) -> String {
    let mut out = String::new();
    let number = |out: &mut String, units: i64| {
        let sign = if units < 0 { "-" } else { "" };
        let units = units.unsigned_abs();
        let _ = write!(out, "{sign}{}.{:03}", units / 1000, units % 1000);
    };
    for ring in region {
        for (i, point) in ring.iter().enumerate() {
            out.push(if i == 0 { 'M' } else { 'L' });
            number(&mut out, point.x);
            out.push(' ');
            number(&mut out, point.y);
        }
        out.push('Z');
    }
    out
}

pub fn hull<'a>(regions: impl Iterator<Item = &'a Region>) -> Vec<Point> {
    let mut points: Vec<(i64, i64)> = regions.flatten().flatten().map(|p| (p.x, p.y)).collect();
    points.sort_unstable();
    points.dedup();
    let mut hull = half_hull(points.iter());
    hull.extend(half_hull(points.iter().rev()));
    hull.iter()
        .map(|&(x, y)| Point {
            x: x as f64 / SCALE,
            y: y as f64 / SCALE,
        })
        .collect()
}

fn half_hull<'a>(points: impl Iterator<Item = &'a (i64, i64)>) -> Vec<(i64, i64)> {
    let mut chain: Vec<(i64, i64)> = Vec::new();
    for &c in points {
        while let [.., a, b] = chain[..] {
            if (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0) > 0 {
                break;
            }
            chain.pop();
        }
        chain.push(c);
    }
    chain.pop();
    chain
}

pub fn solid(polygons: &[Polygon]) -> Region {
    union_subjects_64(&from_polygons(polygons), FillRule::NonZero)
}

pub fn subtract(region: &Region, cut: &Region) -> Region {
    difference_64(region, cut, FillRule::EvenOdd)
}

pub fn overlaps(region: &Region, other: &Region) -> bool {
    !intersect_64(region, other, FillRule::EvenOdd).is_empty()
}

fn is_sliver(ring: &Path64) -> bool {
    let length: f64 = ring
        .iter()
        .zip(ring.iter().cycle().skip(1))
        .map(|(a, b)| ((b.x - a.x) as f64).hypot((b.y - a.y) as f64))
        .sum();
    area(ring).abs() < length * SEAM / 4.0
}

pub fn join(regions: impl Iterator<Item = Region>) -> Region {
    let (outer, holes): (Region, Region) = regions.flatten().partition(|ring| area(ring) > 0.0);
    let grown = outer
        .into_iter()
        .flat_map(|ring| offset(&vec![ring], SEAM))
        .collect();
    let sheet = union_subjects_64(&grown, FillRule::NonZero);
    let mut joined = simplify_paths(&offset(&sheet, -SEAM), SEAM / 4.0, true);
    joined.extend(holes);
    joined
}

fn offset(region: &Region, delta: f64) -> Region {
    inflate_paths_64(region, delta, JoinType::Miter, EndType::Polygon, 4.0, 0.0)
}

fn point64(x: f64, y: f64) -> Point64 {
    Point64::new(x.round() as i64, y.round() as i64)
}
