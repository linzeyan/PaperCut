use crate::paper::{self, Crease, Region};
use crate::{MAX_LAYERS, PaperSize, Point, Polygon, Scenario, SkipReason, Skipped, Step};

#[derive(Clone)]
pub struct Sheet {
    pub region: Region,
    creases: Vec<Crease>,
}

impl Sheet {
    pub fn back(&self) -> bool {
        self.creases.len() % 2 == 1
    }
}

struct Done {
    step: Step,
    stack: Result<Vec<Sheet>, SkipReason>,
}

#[derive(Default)]
pub struct Desk {
    paper: Option<(PaperSize, Vec<Sheet>)>,
    done: Vec<Done>,
}

impl Desk {
    pub fn run(&mut self, scenario: &Scenario) -> (&[Sheet], Vec<Skipped>) {
        if self.paper.as_ref().map(|(size, _)| *size) != Some(scenario.paper) {
            self.paper = Some((scenario.paper, vec![new_sheet(scenario.paper)]));
            self.done.clear();
        }
        let same = self
            .done
            .iter()
            .zip(&scenario.steps)
            .take_while(|(done, step)| done.step == **step)
            .count();
        self.done.truncate(same);
        for step in &scenario.steps[same..] {
            let stack = apply(self.stack(), step);
            self.done.push(Done {
                step: step.clone(),
                stack,
            });
        }
        let skipped = self
            .done
            .iter()
            .enumerate()
            .filter_map(|(index, done)| {
                let reason = *done.stack.as_ref().err()?;
                Some(Skipped { index, reason })
            })
            .collect();
        (self.stack(), skipped)
    }

    fn stack(&self) -> &[Sheet] {
        let latest = self.done.iter().rev().find_map(|d| d.stack.as_ref().ok());
        let blank = self.paper.as_ref().map(|(_, stack)| stack);
        latest.or(blank).map_or(&[], Vec::as_slice)
    }
}

fn new_sheet(PaperSize { width, height }: PaperSize) -> Sheet {
    let corners = [(0.0, 0.0), (width, 0.0), (width, height), (0.0, height)];
    Sheet {
        region: paper::from_polygons(&[Polygon {
            vertices: corners.map(|(x, y)| Point { x, y }).to_vec(),
        }]),
        creases: vec![],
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
        let (stays, moves) = crease.split(&sheet.region);
        if !stays.is_empty() {
            staying.push(Sheet {
                region: stays,
                creases: sheet.creases.clone(),
            });
        }
        if !moves.is_empty() {
            let mut creases = sheet.creases.clone();
            creases.push(crease);
            moving.push(Sheet {
                region: crease.mirror(&moves),
                creases,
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

fn cut(stack: &[Sheet], shape: &Region) -> Result<Vec<Sheet>, SkipReason> {
    if !stack
        .iter()
        .any(|sheet| paper::overlaps(&sheet.region, shape))
    {
        return Err(SkipReason::Misses);
    }
    Ok(stack
        .iter()
        .map(|sheet| Sheet {
            region: paper::subtract(&sheet.region, shape),
            creases: sheet.creases.clone(),
        })
        .filter(|sheet| !sheet.region.is_empty())
        .collect())
}

pub fn unfold(stack: &[Sheet]) -> Region {
    paper::join(stack.iter().map(|sheet| {
        let creases = sheet.creases.iter().rev();
        creases.fold(sheet.region.clone(), |region, c| c.mirror(&region))
    }))
}

#[cfg(test)]
#[path = "replay_tests.rs"]
mod tests;
