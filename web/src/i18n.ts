import { keep, recall } from "./domain/storage";

export type Locale = "en" | "zh-TW";

const en = {
  "app.name": "PaperCut",
  "app.sponsor": "Sponsor",
  "app.sponsorUrl": "https://linzeyan.github.io/support/",
  "app.loadFailed": "The folding engine did not load. Check your connection and reload the page.",
  "app.language": "Language",

  "paper.label": "Paper",
  "paper.width": "Paper width in millimetres",
  "paper.height": "Paper height in millimetres",

  "pane.folded": "Folded paper",
  "pane.unfolded": "Unfolded",

  "action.open": "Open",
  "action.save": "Save",
  "action.undo": "Undo",
  "action.redo": "Redo",
  "action.restart": "New sheet",
  "action.png": "PNG",
  "action.svg": "SVG",
  "action.downloadPng": "Download PNG",
  "action.downloadSvg": "Download SVG",
  "action.cutPolygon": "Cut it out",
  "action.cancel": "Cancel",
  "action.removeStep": "Remove step {n}, {name}",

  "tool.label": "Tools",
  "tool.fold": "Drag fold",
  "tool.crease": "Line fold",
  "tool.freehand": "Freehand",
  "tool.polygon": "Polygon",
  "tool.rect": "Rectangle",
  "tool.circle": "Circle",

  "hint.fold": "Grab the paper anywhere and drag it to where it should land.",
  "hint.crease": "Draw a line across the paper. It folds along the line when you let go.",
  "hint.freehand": "Draw around the part to cut away. The line closes when you let go.",
  "hint.polygon": "Click point by point. Click the first point again to cut.",
  "hint.rect": "Drag a rectangle over the part to cut away.",
  "hint.circle": "Drag outwards from the centre of the circle.",

  "preset.label": "Ready-made folds",
  "preset.rectangle": "Straight halves",
  "preset.rectangle.n": "Straight halves: {n}",
  "preset.triangle": "Diagonal halves",
  "preset.triangle.n": "Diagonal halves: {n}",
  "preset.petals": "Petals",
  "preset.petals.n": "{n} petals",

  "steps.label": "Steps",
  "step.fold": "Fold",
  "steps.empty": "Fold the paper first, then cut. Every step shows up here.",

  "notice.foldMisses": "That fold leaves no paper behind. Drop it on the paper.",
  "notice.creaseMisses": "That line does not cross the paper.",
  "notice.cutMisses": "That cut did not touch the paper.",
  "notice.tooThick": "The paper is too thick to fold again.",
  "notice.newSheet": "New sheet. Undo brings the previous work back.",
  "notice.badFile": "This is not a PaperCut file.",
  "notice.notKept": "The browser cannot keep this sheet. Press Save before you close the page.",
  "notice.exportFailed": "The picture could not be created. Try the SVG instead.",
  "notice.stepIdle": "No effect: this step no longer touches the paper.",
};

export type MessageKey = keyof typeof en;

const zhTW: Record<MessageKey, string> = {
  "app.name": "剪紙",
  "app.sponsor": "贊助開發",
  "app.sponsorUrl": "https://linzeyan.github.io/zh-tw/support/",
  "app.loadFailed": "摺紙引擎沒有載入。請檢查網路後重新整理。",
  "app.language": "語言",

  "paper.label": "紙張",
  "paper.width": "紙張寬度（公釐）",
  "paper.height": "紙張高度（公釐）",

  "pane.folded": "摺好的紙",
  "pane.unfolded": "展開的樣子",

  "action.open": "開啟",
  "action.save": "儲存",
  "action.undo": "復原",
  "action.redo": "重做",
  "action.restart": "換新紙",
  "action.png": "PNG",
  "action.svg": "SVG",
  "action.downloadPng": "下載 PNG",
  "action.downloadSvg": "下載 SVG",
  "action.cutPolygon": "剪下",
  "action.cancel": "取消",
  "action.removeStep": "移除第 {n} 步：{name}",

  "tool.label": "工具",
  "tool.fold": "拖曳摺",
  "tool.crease": "畫線摺",
  "tool.freehand": "手繪",
  "tool.polygon": "多邊形",
  "tool.rect": "方形",
  "tool.circle": "圓形",

  "hint.fold": "抓住紙的任何一點，拖到想要的位置放開。",
  "hint.crease": "在紙上畫一條線，放開就沿著線摺過去。",
  "hint.freehand": "沿著要剪掉的部分畫一圈，放開就剪下。",
  "hint.polygon": "一點一點點出形狀，點回起點就剪下。",
  "hint.rect": "拖出一個方形，放開就剪下。",
  "hint.circle": "從圓心往外拖，放開就剪下。",

  "preset.label": "常用摺法",
  "preset.rectangle": "方形對摺",
  "preset.rectangle.n": "方形對摺 {n} 次",
  "preset.triangle": "三角對摺",
  "preset.triangle.n": "三角對摺 {n} 次",
  "preset.petals": "花瓣",
  "preset.petals.n": "{n} 瓣",

  "steps.label": "步驟",
  "step.fold": "摺紙",
  "steps.empty": "先摺紙，再剪。每一步都會列在這裡。",

  "notice.foldMisses": "這樣摺會整張翻過去。請放在紙的範圍內。",
  "notice.creaseMisses": "這條線沒有穿過紙。",
  "notice.cutMisses": "這一刀沒有剪到紙。",
  "notice.tooThick": "紙太厚，不能再摺了。",
  "notice.newSheet": "換了一張新紙。按「復原」可以找回剛才的作品。",
  "notice.badFile": "這不是剪紙的作品檔。",
  "notice.notKept": "瀏覽器存不下這份作品。關掉頁面前請先按「儲存」。",
  "notice.exportFailed": "圖片沒有產生。請改用 SVG。",
  "notice.stepIdle": "沒有作用：這一步已經碰不到紙。",
};

const bundles: Record<Locale, Record<MessageKey, string>> = { en, "zh-TW": zhTW };
const STORAGE_KEY = "papercut.locale";

export function detectLocale(): Locale {
  const saved = recall(STORAGE_KEY);
  if (saved === "en" || saved === "zh-TW") return saved;
  return navigator.language.toLowerCase().startsWith("zh") ? "zh-TW" : "en";
}

export function rememberLocale(locale: Locale): void {
  keep(STORAGE_KEY, locale);
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function translator(locale: Locale): Translate {
  return (key, vars = {}) =>
    bundles[locale][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name]));
}
