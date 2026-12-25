use std::rc::Rc;

use clipper2_rust::get_bounds_paths;

use crate::paper::{self, Crease, Region};
use crate::ring::{Flat, Ring};
use crate::{MAX_LAYERS, PaperSize, Point, Polygon, SkipReason, Skipped, Step};

#[derive(Clone)]
pub struct Sheet {
    pub rings: Rc<[Rc<Ring>]>,
    creases: Rc<[Crease]>,
}

impl Sheet {
    pub fn back(&self) -> bool {
        self.creases.len() % 2 == 1
    }

    fn hides(&self, below: &Self) -> bool {
        let there = |(index, ring): (usize, &Rc<Ring>)| {
            self.rings[index].looks_like(&ring.points)
                || self.rings.iter().any(|own| own.looks_like(&ring.points))
        };
        self.rings.len() == below.rings.len() && below.rings.iter().enumerate().all(there)
    }
}

pub fn visible(stack: &[Sheet]) -> Vec<&Sheet> {
    let mut seen: Vec<&Sheet> = Vec::new();
    for sheet in stack.iter().rev() {
        if !seen.iter().any(|above| above.hides(sheet)) {
            seen.push(sheet);
        }
    }
    seen.reverse();
    seen
}

struct Done {
    cut: bool,
    stack: Result<Vec<Sheet>, SkipReason>,
}

#[derive(Default)]
pub struct Desk {
    paper: Option<(PaperSize, Vec<Sheet>)>,
    done: Vec<Done>,
    outline: Outline,
}

#[derive(Default)]
struct Outline {
    outer: Vec<Rc<Flat>>,
    region: Region,
}

pub struct Unfolded {
    pub outline: Region,
    pub inside: Vec<Rc<Flat>>,
}

impl Desk {
    pub fn run(&mut self, paper: PaperSize, keep: usize, steps: &[Step]) -> Vec<Skipped> {
        if self.paper.as_ref().map(|(size, _)| *size) != Some(paper) {
            self.paper = Some((paper, vec![new_sheet(paper)]));
        }
        self.done.truncate(keep);
        for step in steps {
            let stack = apply(self.stack(), step);
            let cut = matches!(step, Step::Cut { .. });
            self.done.push(Done { cut, stack });
        }
        self.done
            .iter()
            .enumerate()
            .filter_map(|(index, done)| {
                let reason = *done.stack.as_ref().err()?;
                Some(Skipped { index, reason })
            })
            .collect()
    }

    pub fn unfolded(&mut self) -> Unfolded {
        let (outer, inside) = flats(self.latest(|done| done.cut));
        let known = &self.outline.outer;
        if known.len() != outer.len() || !known.iter().zip(&outer).all(|(a, b)| Rc::ptr_eq(a, b)) {
            let region = paper::join(outer.iter().map(|flat| flat.grown()));
            self.outline = Outline { outer, region };
        }
        Unfolded {
            outline: self.outline.region.clone(),
            inside,
        }
    }

    pub fn stack(&self) -> &[Sheet] {
        self.latest(|_| true)
    }

    fn latest(&self, wanted: impl Fn(&Done) -> bool) -> &[Sheet] {
        let done = self.done.iter().rev().filter(|done| wanted(done));
        let blank = self.paper.as_ref().map(|(_, stack)| stack);
        done.filter_map(|done| done.stack.as_ref().ok())
            .next()
            .or(blank)
            .map_or(&[], Vec::as_slice)
    }
}

fn flats(stack: &[Sheet]) -> (Vec<Rc<Flat>>, Vec<Rc<Flat>>) {
    let (mut outer, mut inside) = (vec![], vec![]);
    for sheet in stack {
        let (pieces, holes): (Vec<&Rc<Ring>>, Vec<_>) =
            sheet.rings.iter().partition(|ring| ring.flat.outer);
        inside.extend(holes.iter().map(|hole| hole.flat.clone()));
        let one = pieces.len() == 1;
        for piece in pieces {
            let loose = !one && holes.iter().any(|hole| hole.encloses(piece));
            if loose { &mut inside } else { &mut outer }.push(piece.flat.clone());
        }
    }
    (outer, inside)
}

fn new_sheet(PaperSize { width, height }: PaperSize) -> Sheet {
    let corners = [(0.0, 0.0), (width, 0.0), (width, height), (0.0, height)];
    let region = paper::from_polygons(&[Polygon {
        vertices: corners.map(|(x, y)| Point { x, y }).to_vec(),
    }]);
    Sheet {
        rings: region
            .into_iter()
            .map(|ring| Ring::new(ring, &[]))
            .collect(),
        creases: [].into(),
    }
}

fn apply(stack: &[Sheet], step: &Step) -> Result<Vec<Sheet>, SkipReason> {
    match step {
        Step::Fold { line, side } => Crease::new(*line, *side)
            .ok_or(SkipReason::Misses)
            .and_then(|crease| fold(stack, crease)),
        Step::Cut { paths } => cut(stack, &paper::solid(paths)),
    }
}

fn fold(stack: &[Sheet], crease: Crease) -> Result<Vec<Sheet>, SkipReason> {
    let mut staying = Vec::new();
    let mut moving = Vec::new();
    for sheet in stack {
        let [stays, moves] = split(sheet, &crease);
        if !stays.is_empty() {
            staying.push(Sheet {
                rings: stays.into(),
                creases: sheet.creases.clone(),
            });
        }
        if !moves.is_empty() {
            moving.push(Sheet {
                rings: moves.iter().map(|ring| ring.mirrored(&crease)).collect(),
                creases: sheet.creases.iter().copied().chain([crease]).collect(),
            });
        }
    }
    if staying.is_empty() || moving.is_empty() {
        return Err(SkipReason::Misses);
    }
    if staying.len() + moving.len() > MAX_LAYERS {
        return Err(SkipReason::TooThick);
    }
    staying.extend(moving.into_iter().rev());
    Ok(staying)
}

fn split(sheet: &Sheet, crease: &Crease) -> [Vec<Rc<Ring>>; 2] {
    let mut halves = [vec![], vec![]];
    let mut across = Region::new();
    for ring in sheet.rings.iter().filter(|ring| !ring.sliver) {
        match crease.moves(&ring.points, &ring.bounds) {
            Some(moves) => halves[usize::from(moves)].push(ring.clone()),
            None => across.push(ring.points.clone()),
        }
    }
    if !across.is_empty() {
        for (half, part) in halves.iter_mut().zip(crease.split(&across)) {
            half.extend(part.into_iter().map(|ring| Ring::new(ring, &sheet.creases)));
        }
    }
    halves
}

fn cut(stack: &[Sheet], shape: &Region) -> Result<Vec<Sheet>, SkipReason> {
    let bounds = get_bounds_paths(shape);
    let near = |sheet: &Sheet| -> Region {
        let near = sheet
            .rings
            .iter()
            .filter(|ring| ring.bounds.intersects(&bounds));
        near.map(|ring| ring.points.clone()).collect()
    };
    let near: Vec<Region> = stack.iter().map(near).collect();
    if !near.iter().any(|region| paper::overlaps(region, shape)) {
        return Err(SkipReason::Misses);
    }
    let sheets = stack.iter().zip(&near).map(|(sheet, near)| {
        if near.is_empty() {
            return sheet.clone();
        }
        let (known, mut rings): (Vec<_>, Vec<_>) =
            (sheet.rings.iter().cloned()).partition(|ring| ring.bounds.intersects(&bounds));
        rings.extend(paper::subtract(near, shape).into_iter().map(|points| {
            let same = known.iter().find(|ring| ring.runs_along(&points));
            same.cloned()
                .unwrap_or_else(|| Ring::new(points, &sheet.creases))
        }));
        Sheet {
            rings: rings.into(),
            creases: sheet.creases.clone(),
        }
    });
    Ok(sheets.filter(|sheet| !sheet.rings.is_empty()).collect())
}

#[cfg(test)]
#[path = "replay_tests.rs"]
mod tests;
