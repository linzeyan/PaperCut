export type Locale = "en" | "zh-TW";

type Dict = Record<string, string>;

const en: Dict = {
  "app.title": "PaperCut (M1 Scaffold)",
  "app.currentSteps": "Current steps: {count}",
  "app.mode": "Mode: {mode}",
  "app.replayingSuffix": " (replaying)",
  "app.unfoldedResult": "Unfolded Result",
  "app.foldedSilhouette": "Folded Silhouette",
  "app.foldWorkspace": "Fold/Cut Workspace",
  "app.finalResult": "Final Unfolded Result",
  "app.locale": "Language",
  "app.quickActions": "Quick Actions",
  "app.instructionsIdle": "Start by picking a fold line.",
  "app.instructionsPickFoldP1": "Click the first point of the fold line.",
  "app.instructionsPickFoldP2": "Click the second point to apply the fold.",
  "app.instructionsDrawRectCut": "Drag on canvas to apply a rectangle cut.",
  "app.instructionsDrawFreehandCut": "Draw freehand points, then commit.",
  "app.instructionsDrawPolygonCut": "Click polygon points, then commit.",
  "app.instructionsDrawCircleCut": "Drag on canvas to apply a circle cut.",
  "app.advanced": "Advanced Tools",
  "app.steps": "Steps",
  "app.sponsor": "Sponsor",
  "app.sponsorUrl": "https://linzeyan.github.io/support/",
  "app.noSteps": "No steps yet. Pick a tool to start.",

  "button.addDemoFold": "Add Demo Fold",
  "button.addDemoCut": "Add Demo Cut",
  "button.addFoldFromInputs": "Add Fold From Inputs",
  "button.addRectCutFromInputs": "Add Rect Cut From Inputs",
  "button.addCircleCutFromInputs": "Add Circle Cut From Inputs",
  "button.pickFoldPointsOnCanvas": "Pick Fold Points On Canvas",
  "button.drawRectCutOnCanvas": "Draw Rect Cut On Canvas",
  "button.drawFreehandCutOnCanvas": "Draw Freehand Cut On Canvas",
  "button.commitFreehandCut": "Commit Freehand Cut",
  "button.clearFreehandPath": "Clear Freehand Path",
  "button.drawPolygonCutOnCanvas": "Draw Polygon Cut On Canvas",
  "button.commitPolygonCut": "Commit Polygon Cut",
  "button.clearPolygonPath": "Clear Polygon Path",
  "button.export": "Export",
  "button.cancel": "Cancel",
  "button.undo": "Undo",
  "button.redo": "Redo",
  "button.replay": "Replay",
  "button.quickFold": "Pick Fold Line",
  "button.quickRectCut": "Rect Cut On Canvas",
  "button.exportScenarioJson": "Export Scenario JSON",
  "button.exportUnfoldedSvg": "Export Unfolded SVG",
  "button.reset": "Reset",
  "button.setPaperSize": "Set Paper Size",

  "tool.fold": "Fold",
  "tool.rectCut": "Rect Cut",
  "tool.circleCut": "Circle Cut",
  "tool.freehand": "Freehand",
  "tool.polygon": "Polygon",

  "label.freehandPoints": "{count} points captured",
  "label.polygonVertices": "{count} vertices",
  "label.paperWidth": "Paper Width",
  "label.paperHeight": "Paper Height",
  "label.foldP1X": "Fold P1 X",
  "label.foldP1Y": "Fold P1 Y",
  "label.foldP2X": "Fold P2 X",
  "label.foldP2Y": "Fold P2 Y",
  "label.foldSide": "Fold Side",
  "label.foldKind": "Fold Kind",
  "label.cutX": "Cut X",
  "label.cutY": "Cut Y",
  "label.cutW": "Cut W",
  "label.cutH": "Cut H",
  "label.circleCx": "Circle CX",
  "label.circleCy": "Circle CY",
  "label.circleR": "Circle R",
  "label.circleSegments": "Circle Segments",

  "option.positive": "positive",
  "option.negative": "negative",
  "option.valley": "valley",
  "option.mountain": "mountain",

  "mode.idle": "idle",
  "mode.pickFoldP1": "pickFoldP1",
  "mode.pickFoldP2": "pickFoldP2",
  "mode.drawRectCut": "drawRectCut",
  "mode.drawFreehandCut": "drawFreehandCut",
  "mode.drawPolygonCut": "drawPolygonCut",

  "error.foldLineIdentical": "Fold line points must not be identical",
  "error.cutRectPositive": "Cut rectangle width and height must be positive",
  "error.cutCircleRadiusPositive": "Cut circle radius must be positive",
  "error.cutCircleSegments": "Cut circle segments must be >= 3",
  "error.freehandNeed3": "Freehand cut requires at least 3 points",
  "error.freehandInvalid": "Invalid freehand path",
  "error.polygonNeed3": "Polygon cut requires at least 3 points",
  "error.polygonInvalid": "Invalid polygon path",
  "error.dragRectNonZero": "Drag rectangle needs non-zero width and height",
  "error.dragCircleNonZero": "Circle drag radius must be non-zero",
  "error.paperPositive": "Paper width and height must be positive",
  "error.unknownReplay": "Unknown replay error",

  "label.symFoldN": "Symmetric folds",
  "label.symFoldLayers": "{n} layers",
  "button.applySymmetricFolds": "Apply Symmetric Folds",
};

const zhTW: Dict = {
  "app.title": "PaperCut（M1 骨架）",
  "app.currentSteps": "目前步驟：{count}",
  "app.mode": "模式：{mode}",
  "app.replayingSuffix": "（重算中）",
  "app.unfoldedResult": "展開結果",
  "app.foldedSilhouette": "摺疊輪廓",
  "app.foldWorkspace": "摺紙/剪裁工作區",
  "app.finalResult": "最終展開結果",
  "app.locale": "語言",
  "app.quickActions": "快速操作",
  "app.instructionsIdle": "先開始設定摺線。",
  "app.instructionsPickFoldP1": "請在畫布點選摺線第一點。",
  "app.instructionsPickFoldP2": "請點選第二點以套用摺線。",
  "app.instructionsDrawRectCut": "請在畫布拖曳矩形完成剪裁。",
  "app.instructionsDrawFreehandCut": "請先畫自由曲線，再提交剪裁。",
  "app.instructionsDrawPolygonCut": "請先點多邊形頂點，再提交剪裁。",
  "app.instructionsDrawCircleCut": "請在畫布拖曳圓形完成剪裁。",
  "app.advanced": "進階工具",
  "app.steps": "步驟",
  "app.sponsor": "贊助開發",
  "app.sponsorUrl": "https://linzeyan.github.io/zh-tw/support/",
  "app.noSteps": "尚無步驟，請選擇工具開始。",

  "button.addDemoFold": "新增示範摺線",
  "button.addDemoCut": "新增示範剪裁",
  "button.addFoldFromInputs": "從輸入新增摺線",
  "button.addRectCutFromInputs": "從輸入新增矩形剪裁",
  "button.addCircleCutFromInputs": "從輸入新增圓形剪裁",
  "button.pickFoldPointsOnCanvas": "在畫布點選摺線",
  "button.drawRectCutOnCanvas": "在畫布拖曳矩形剪裁",
  "button.drawFreehandCutOnCanvas": "在畫布自由手繪剪裁",
  "button.commitFreehandCut": "提交自由手繪剪裁",
  "button.clearFreehandPath": "清除自由手繪路徑",
  "button.drawPolygonCutOnCanvas": "在畫布點選多邊形剪裁",
  "button.commitPolygonCut": "提交多邊形剪裁",
  "button.clearPolygonPath": "清除多邊形路徑",
  "button.export": "匯出",
  "button.cancel": "取消",
  "button.undo": "復原",
  "button.redo": "重做",
  "button.replay": "重算",
  "button.quickFold": "在畫布設定摺線",
  "button.quickRectCut": "在畫布矩形剪裁",
  "button.exportScenarioJson": "匯出 Scenario JSON",
  "button.exportUnfoldedSvg": "匯出展開 SVG",
  "button.reset": "重設",
  "button.setPaperSize": "設定紙張尺寸",

  "tool.fold": "折疊",
  "tool.rectCut": "矩形剪",
  "tool.circleCut": "圓形剪",
  "tool.freehand": "手繪剪",
  "tool.polygon": "多邊形剪",

  "label.freehandPoints": "已記錄 {count} 個點",
  "label.polygonVertices": "已記錄 {count} 個頂點",
  "label.paperWidth": "紙張寬度",
  "label.paperHeight": "紙張高度",
  "label.foldP1X": "摺線 P1 X",
  "label.foldP1Y": "摺線 P1 Y",
  "label.foldP2X": "摺線 P2 X",
  "label.foldP2Y": "摺線 P2 Y",
  "label.foldSide": "摺線方向側",
  "label.foldKind": "摺線種類",
  "label.cutX": "剪裁 X",
  "label.cutY": "剪裁 Y",
  "label.cutW": "剪裁寬",
  "label.cutH": "剪裁高",
  "label.circleCx": "圓心 CX",
  "label.circleCy": "圓心 CY",
  "label.circleR": "半徑 R",
  "label.circleSegments": "圓多邊形邊數",

  "option.positive": "positive",
  "option.negative": "negative",
  "option.valley": "valley",
  "option.mountain": "mountain",

  "mode.idle": "待機",
  "mode.pickFoldP1": "選擇摺線第一點",
  "mode.pickFoldP2": "選擇摺線第二點",
  "mode.drawRectCut": "拖曳矩形剪裁",
  "mode.drawFreehandCut": "自由手繪剪裁",
  "mode.drawPolygonCut": "點選多邊形剪裁",

  "error.foldLineIdentical": "摺線兩點不能相同",
  "error.cutRectPositive": "矩形剪裁寬高必須大於 0",
  "error.cutCircleRadiusPositive": "圓形剪裁半徑必須大於 0",
  "error.cutCircleSegments": "圓形邊數必須大於等於 3",
  "error.freehandNeed3": "自由手繪剪裁至少需要 3 個點",
  "error.freehandInvalid": "自由手繪路徑無效",
  "error.polygonNeed3": "多邊形剪裁至少需要 3 個點",
  "error.polygonInvalid": "多邊形路徑無效",
  "error.dragRectNonZero": "矩形拖曳寬高不能為 0",
  "error.dragCircleNonZero": "圓形拖曳半徑不能為 0",
  "error.paperPositive": "紙張寬高必須大於 0",
  "error.unknownReplay": "重算時發生未知錯誤",

  "label.symFoldN": "對稱對折次數",
  "label.symFoldLayers": "{n} 層",
  "button.applySymmetricFolds": "套用對稱對折",
};

const bundles: Record<Locale, Dict> = {
  en,
  "zh-TW": zhTW,
};

export function detectLocale(): Locale {
  if (typeof navigator === "undefined") {
    return "en";
  }
  const lang = navigator.language.toLowerCase();
  if (lang.startsWith("zh-tw") || lang.startsWith("zh-hant") || lang === "zh") {
    return "zh-TW";
  }
  return "en";
}

export function t(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const dict = bundles[locale] ?? bundles.en;
  const template = dict[key] ?? /* v8 ignore next */ bundles.en[key] ?? key;
  if (!vars) {
    return template;
  }
  return Object.entries(vars).reduce(
    (acc, [name, value]) => acc.split(`{${name}}`).join(String(value)),
    template,
  );
}
