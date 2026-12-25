import type { PaperSize } from "../domain/types";

export const PAPER_RED = "#c8202f";
const PNG_LONG_SIDE = 2400;

export function sheetToSvg(sheet: string, { width, height }: PaperSize): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">`,
    `<path fill="${PAPER_RED}" fill-rule="evenodd" d="${sheet}"/>`,
    "</svg>",
  ].join("");
}

export async function sheetToPng(sheet: string, paper: PaperSize): Promise<Blob> {
  const scale = PNG_LONG_SIDE / Math.max(paper.width, paper.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(paper.width * scale);
  canvas.height = Math.round(paper.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas is not available");
  context.scale(scale, scale);
  context.fillStyle = PAPER_RED;
  context.fill(new Path2D(sheet), "evenodd");
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))));
  });
}

export function download(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
