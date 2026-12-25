# 剪紙 PaperCut

<img src="web/public/icon.svg" width="96" height="96" alt="">

在畫面上摺紙、剪紙，馬上看到展開的圖案：<https://papercutting.pages.dev>

- **自由摺**：抓住紙的任何一點，拖到想要的位置；或在紙上畫一條線，沿著線摺。可以一直摺下去。
- **現成摺法**：方形對摺或三角對摺一到六次，或摺成 4、5、6、8 瓣。選好之後可以接著自己摺。
- **剪**：手繪、多邊形、方形、圓形。還在畫的時候，展開的樣子就跟著變。
- 每一步都能復原，或從步驟列單獨拿掉。
- 存成 PNG、實際尺寸的 SVG（可以給切割機用），或存成作品檔下次再開。

滑鼠、觸控筆、手指都能用，有中文和英文介面。所有運算都在瀏覽器裡，不會上傳。

## 開發

需要 [mise](https://mise.jdx.dev)、Rust（rustup）、Node 22 和 pnpm。

```bash
make setup   # 安裝工具和依賴
make run     # 開發伺服器
make check   # push 前要過的檢查
```

其他指令看 `make`。推到 `main` 會跑測試並部署網站。

- `crates/geom-core`：摺、剪、展開的幾何，Rust 編譯成 WebAssembly
- `web`：介面，React
- `docs/spec.md`：規格與作品檔格式

## 授權

程式碼採 Apache License 2.0（見 `LICENSE`）。

## 贊助

贊助完全自願，不會解鎖任何功能。除了 Ko-fi，也可以用 [USDT 或 BTC](https://linzeyan.github.io/zh-tw/support/)。

<a href="https://ko-fi.com/C7A32D2NFU"><img height="36" src="https://storage.ko-fi.com/cdn/kofi6.png?v=6" alt="Buy Me a Coffee at ko-fi.com"></a>
