use std::cell::OnceCell;
use std::rc::Rc;

use clipper2_rust::{
    Path64, Point64, PointInPolygonResult, Rect64, area, get_bounds_path, point_in_polygon,
};

use crate::paper::{self, Crease, Region};

const UNSEEN: i64 = 4;

pub struct Flat {
    pub points: Path64,
    pub outer: bool,
    grown: OnceCell<Region>,
    path: OnceCell<String>,
}

impl Flat {
    pub fn grown(&self) -> &Region {
        self.grown.get_or_init(|| paper::grow(&self.points))
    }

    pub fn path(&self) -> &str {
        self.path.get_or_init(|| paper::path_data([&self.points]))
    }
}

pub struct Ring {
    pub points: Path64,
    pub flat: Rc<Flat>,
    pub bounds: Rect64,
    pub sliver: bool,
    path: OnceCell<String>,
}

impl Ring {
    pub fn new(points: Path64, creases: &[Crease]) -> Rc<Self> {
        let flat = creases
            .iter()
            .rev()
            .fold(points.clone(), |ring, crease| crease.mirror(&ring));
        let outer = area(&flat) > 0.0;
        let sliver = paper::is_sliver(&points);
        Self::with_flat(
            points,
            sliver,
            Rc::new(Flat {
                points: flat,
                outer,
                grown: OnceCell::new(),
                path: OnceCell::new(),
            }),
        )
    }

    pub fn mirrored(&self, crease: &Crease) -> Rc<Self> {
        Self::with_flat(crease.mirror(&self.points), self.sliver, self.flat.clone())
    }

    pub fn path(&self) -> &str {
        self.path.get_or_init(|| paper::path_data([&self.points]))
    }

    pub fn runs_along(&self, points: &Path64) -> bool {
        self.within(points, 0)
    }

    pub fn looks_like(&self, points: &Path64) -> bool {
        self.within(points, UNSEEN)
    }

    fn within(&self, points: &Path64, slack: i64) -> bool {
        let near =
            |a: &Point64, b: &Point64| (a.x - b.x).abs() <= slack && (a.y - b.y).abs() <= slack;
        let from = |start: usize| {
            let (tail, head) = points.split_at(start);
            let mut pairs = head.iter().chain(tail).zip(&self.points);
            pairs.all(|(a, b)| near(a, b))
        };
        self.points.len() == points.len()
            && (0..points.len()).any(|start| near(&points[start], &self.points[0]) && from(start))
    }

    pub fn encloses(&self, piece: &Self) -> bool {
        let spots = piece.points.iter();
        self.bounds.contains_rect(&piece.bounds)
            && spots
                .map(|point| point_in_polygon(*point, &self.points))
                .find(|place| *place != PointInPolygonResult::IsOn)
                == Some(PointInPolygonResult::IsInside)
    }

    fn with_flat(points: Path64, sliver: bool, flat: Rc<Flat>) -> Rc<Self> {
        Rc::new(Self {
            bounds: get_bounds_path(&points),
            sliver,
            points,
            flat,
            path: OnceCell::new(),
        })
    }
}
