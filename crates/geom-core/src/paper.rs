use clipper2_rust::{
    EndType, FillRule, JoinType, Path64, Paths64, Point64, Rect64, area, difference_64,
    inflate_paths_64, intersect_64, simplify_paths, union_subjects_64,
};

use crate::{Line, Point, Polygon, Side};

const SCALE: f64 = 1000.0;

const SEAM: f64 = 10.0;

const CLEAR: f64 = 2.0;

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

    pub fn moves(&self, ring: &Path64, bounds: &Rect64) -> Option<bool> {
        let one_side = |points: &[Point64]| {
            let mut sides = points.iter().map(|point| {
                let distance = self.distance(point);
                (distance.abs() > CLEAR).then_some(distance > 0.0)
            });
            let first = sides.next()??;
            sides.all(|side| side == Some(first)).then_some(first)
        };
        let positive = one_side(&bounds.as_path()).or_else(|| one_side(ring))?;
        Some(positive == (self.side == Side::Positive))
    }

    pub fn split(&self, region: &Region) -> [Region; 2] {
        [false, true].map(|moving| {
            let mut part = intersect_64(region, &self.half_plane(moving), FillRule::EvenOdd);
            part.retain(|ring| !is_sliver(ring));
            part
        })
    }

    pub fn mirror(&self, ring: &Path64) -> Path64 {
        let Line { p1, p2 } = self.line;
        let (ox, oy) = (p1.x * SCALE, p1.y * SCALE);
        let (dx, dy) = (p2.x - p1.x, p2.y - p1.y);
        let length2 = dx * dx + dy * dy;
        ring.iter()
            .rev()
            .map(|p| {
                let (x, y) = (p.x as f64, p.y as f64);
                let t = ((x - ox) * dx + (y - oy) * dy) / length2;
                point64(2.0 * (ox + t * dx) - x, 2.0 * (oy + t * dy) - y)
            })
            .collect()
    }

    fn distance(&self, point: &Point64) -> f64 {
        let Line { p1, p2 } = self.line;
        let (dx, dy) = (p2.x - p1.x, p2.y - p1.y);
        let (x, y) = (point.x as f64 - p1.x * SCALE, point.y as f64 - p1.y * SCALE);
        (dx * y - dy * x) / dx.hypot(dy)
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

pub fn path_data<'a>(rings: impl IntoIterator<Item = &'a Path64>) -> String {
    let mut out = String::new();
    for ring in rings {
        for (i, point) in ring.iter().enumerate() {
            out.push(if i == 0 { 'M' } else { 'L' });
            push_millimetres(&mut out, point.x);
            out.push(' ');
            push_millimetres(&mut out, point.y);
        }
        out.push('Z');
    }
    out
}

fn push_millimetres(out: &mut String, units: i64) {
    if units < 0 {
        out.push('-');
    }
    let mut rest = units.unsigned_abs();
    let mut text = [b'0'; 24];
    let mut start = text.len();
    while rest > 0 || start > text.len() - 5 {
        start -= 1;
        if start == text.len() - 4 {
            text[start] = b'.';
        } else {
            text[start] = b'0' + (rest % 10) as u8;
            rest /= 10;
        }
    }
    out.extend(text[start..].iter().map(|&digit| digit as char));
}

pub fn hull<'a>(rings: impl Iterator<Item = &'a Path64>) -> Vec<Point> {
    let mut points: Vec<(i64, i64)> = rings.flatten().map(|p| (p.x, p.y)).collect();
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

pub fn is_sliver(ring: &Path64) -> bool {
    let length: f64 = ring
        .iter()
        .zip(ring.iter().cycle().skip(1))
        .map(|(a, b)| (((b.x - a.x).pow(2) + (b.y - a.y).pow(2)) as f64).sqrt())
        .sum();
    area(ring).abs() < length * SEAM / 4.0
}

pub fn grow(ring: &Path64) -> Region {
    offset(&vec![ring.clone()], SEAM)
}

pub fn join<'a>(grown: impl Iterator<Item = &'a Region>) -> Region {
    let sheet = union_subjects_64(&grown.flatten().cloned().collect(), FillRule::NonZero);
    simplify_paths(&offset(&sheet, -SEAM), SEAM / 4.0, true)
}

fn offset(region: &Region, delta: f64) -> Region {
    inflate_paths_64(region, delta, JoinType::Miter, EndType::Polygon, 4.0, 0.0)
}

fn point64(x: f64, y: f64) -> Point64 {
    Point64::new(x.round() as i64, y.round() as i64)
}
