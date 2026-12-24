# WearLens web app(D3.js v7,純靜態)

## 執行方式(離線可用)
D3 已放在 `lib/`,不需要網路。因為瀏覽器會阻擋 `file://` 讀取資料檔,請用本機伺服器開啟:

- **VS Code Live Server**:在 `web/index.html` 上按右鍵,選 *Open with Live Server*。
- 或在 `web/` 資料夾執行:

```bash
python -m http.server 8000
```

  然後開啟 http://localhost:8000

建議使用 Chrome 或 Edge,視窗寬 ≥ 1280 px。

## 資料檔(由 `scripts/build_web_data.py` 產生,請勿手動修改)
| 檔案 | 內容 |
|---|---|
| `data/runs.csv` | 每個 run 一列:標籤、層、層內位置、21 個特徵 |
| `data/meta.json` | 機台、刀具、特徵說明、資料限制 |
| `data/envelopes.bin` | 每個 run 的訊號包絡(Uint16,6418 × 3 × 200) |
| `data/snippets.json` | 代表性 run 的 20 ms 原始力波形 |

重建網頁資料:
```bash
python scripts/build_web_data.py
```

## 版面(起始頁 + 三個步驟)
- **起始頁**:三格示意動畫(端銑刀切削 → 刀刃磨耗 → 主軸扭矩上升;非量測資料),按鈕進入步驟 1;點左上角 WearLens 可回到起始頁。
- **步驟 1:固定時間換刀夠好嗎?** 壽命使用/浪費長條(換刀線可拖曳)、四種換刀規則比較、九把刀的磨耗曲線。
- **步驟 2:訊號能當換刀警報嗎?** 特徵與磨耗的 Spearman ρ 熱圖、特徵對 VB 散布圖、警報觸發時間。
- **步驟 3:這個跳升真的是磨耗嗎?** 單刀時間軸(含被標記的層)、run 內訊號條帶、兩個 run 的細節比較。
- 每個步驟的標題就是結論,依目前設定即時產生(`js/concl.js`)。
- 步驟 2、3 的「警報設定」可調整門檻、特徵、正規化等;非預設的設定會顯示成標籤,點一下即移除。
- 網址參數:`?lang=en|zh` 指定語言(否則沿用上次選擇,預設英文);`?step=1|2|3` 直接開某個步驟。
- 顏色集中定義在 `css/style.css` 的 `:root`:三台機台各一色(另以線型區分),`--alarm` 只用於警報、磨耗上限與被標記的層。
- 字型由 Google Fonts 載入;離線時改用系統字型,功能不受影響。

## 程式結構
| 檔案 | 功能 |
|---|---|
| `js/main.js` | 載入資料、步驟切換、警報設定、連動 |
| `js/state.js` | 共用狀態(publish/subscribe)與顏色名稱 |
| `js/i18n.js` | 中英文字 |
| `js/intro.js` | 起始頁動畫 |
| `js/concl.js` | 各步驟的即時結論文字 |
| `js/analysis.js` | 分析元件:正規化、Spearman、壽命/門檻、滑動中位數、層級診斷 |
| `js/motion.js` | 圖形更新時的轉場 |
| `js/text.js` | 讓 SVG 圖形可用滑鼠與鍵盤操作的共用函式 |
| `js/v1_wear.js` | 磨耗曲線 |
| `js/v2_life.js` | 換刀規則:壽命長條、規則比較表、警報時間 |
| `js/v3_rank.js` | 相關係數熱圖 |
| `js/v4_scatter.js` | 特徵對 VB 散布圖 |
| `js/v5_timeline.js` | 單刀時間軸 |
| `js/v6_detail.js` | run 細節比較 |
| `js/v7_param.js` | 警報參數圖(在步驟 2 的警報設定內) |
| `js/v8_raster.js` | run 內訊號條帶 |
