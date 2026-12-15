# Wei-Hao Chiu 個人學術網站：架構、檔案與功能維護手冊

> Repository：<https://github.com/weihaochiu/weihaochiu.github.io>  
> 正式網站：<https://weihaochiu.github.io/>  
> 預設分支：`main`  
> 本文件盤點日期：2026-12-15
> 本文件用途：作為網站的單一架構索引。每次修改網站、資料格式、自動化流程、外部連結或分析功能時，必須同步更新本文件，並完成第 12 節的回歸檢查，避免原有功能遺失。

## 1. 網站定位與技術架構

本網站是部署於 GitHub Pages 的靜態個人學術網站，不使用後端伺服器或資料庫。公開頁面由 HTML、CSS 與 JavaScript 組成；學術成果、引用指標、期刊資料與 Open Access 連結主要儲存在 JSON。Python scripts 配合 GitHub Actions 定期更新外部資料，`scripts/build_seo.py` 再依 JSON 重新產生論文個別頁、SEO metadata、`sitemap.xml`、`robots.txt` 與 `llms.txt`。

主要資料流：

```mermaid
flowchart TD
  A[外部資料來源] --> B[Python 更新程式]
  B --> C[data 與 assets/data JSON]
  C --> D[build_seo.py]
  D --> E[公開 HTML 與 SEO 檔案]
  C --> F[瀏覽器 JavaScript]
  F --> G[公開頁面與隱藏分析頁]
  H[GitHub Actions] --> B
  H --> D
```

本次盤點有 150 個 HTML、32 個 JSON、54 個 Python、16 個 JavaScript、8 個 CSS 與 16 個 workflow YAML，包含測試與其資料，排除本機備份和暫存目錄。

## 2. 公開頁面與站內路由

| 檔案 | 網址 | 功能 | 主要資料／程式依賴 |
|---|---|---|---|
| `index.html` | `/`、`/index.html` | 首頁、個人簡介、主要統計、精選研究與入口 | `assets/css/styles.css`、`assets/js/app.js`、多個 `data/*.json` |
| `about.html` | `/about.html` | Experience（含 Review Activity）、Education、Awards | `build_seo.py`、`review_activity.json`、`app.js`、`awards.json` |
| `research.html` | `/research.html` | 研究主題、研究領域與代表成果 | `research.css`、`research.js`、`research_areas.json`、`publications.json` |
| `publications.html` | `/publications.html` | 出版品分類入口、舊分類與單篇書籤轉址 | `build_seo.py` 產生分類連結與舊錨點對照 |
| `publications/<category>/index.html` | `/publications/international-journals/`、`chinese-journals/`、`conferences/`、`theses/`（同層） | 各分類的靜態清單、專屬篩選與排序 | `collection_pages.py`、`app.js`、`publications.json`、`conference_series.json`、taxonomy 與各引用來源 |
| `publications/*.html` | `/publications/<DOI-slug>.html` | 每篇論文的 SEO 友善個別頁；顯示基本資料、內容欄位與外部按鈕 | 由 `build_seo.py` 依資料 JSON 產生；載入 `../assets/js/app.js` |
| `patents.html` | `/patents.html` | 專利列表、年份統計與外部專利連結 | `app.js`、`patents.json` |
| `projects.html` | `/projects.html` | 計畫列表、角色、期間與外部資料連結 | `app.js`、`projects.json` |
| `awards.html` | `/awards.html` | 舊入口，重新導向 `about.html#awards` | redirect/noindex 頁 |
| `education.html` | `/education.html` | 舊入口，重新導向 `about.html#education` | redirect/noindex 頁 |
| `experience.html` | `/experience.html` | 舊入口，重新導向 `about.html#experience` | redirect/noindex 頁 |
| `404.html` | 不存在的路徑 | GitHub Pages 找不到頁面時的引導頁 | `styles.css` |

固定主導覽連結為 `About`、`News`、`Research`、`Publications`、`Patents`、`Projects`。修改任何頁面時，必須確認桌面與行動版導覽一致，且 publication 子頁使用正確的 `../` 相對路徑。

## 3. 非公開導覽的分析頁面

這些頁面沒有放在公開主選單，但知道網址者仍可開啟；它們不是帳號登入保護頁面。

| 檔案 | 功能 | 主要依賴 |
|---|---|---|
| `publication-insights-4d8c7a.html` | Publication Insights：內容完整度、年度論文與引用、JCR／IF、共同作者網路、國際合作摘要、年度趨勢、合作國家／機構、影響力比較與逐篇查核表；支援 CSV／PNG | `publications.json`、`journals.json`、OpenAlex/Crossref metrics、`international-collaboration-insights.js` |
| `website-insight-ea929558.html` | Website Insights：GA4 流量摘要、Traffic channels、Top traffic sources，以及 DOI、OA PDF、Google Scholar、OpenAlex、Crossref、ORCID、Email、CV、Share、Patent 等互動事件 | `assets/data/ga-summary.json`、`app.js` |
| `bems-fe5049fb.html` | BEMS 後台入口，提供監測、分析及作者列表的連結 | 各後台模組 |
| `actions-monitor-4d8c7a.html` | 監看工作流程。後台導覽可開啟作者列表 | `assets/css/styles.css` 的 `.admin-nav` |
| `author-list-4d8c7a.html` | 作者列表，顯示欄位覆蓋率，支援欄名排序、篩選及 CSV 匯出 | `app.js`、`publication-author-identity.js`、`author-list.js`、`author-list.css` |

作者列表沿用 BEMS 的隱藏網址與 `noindex` 設定。公開導覽、`sitemap.xml` 和 `llms.txt` 不列出此頁。`scripts/build_seo.py` 依 `PRIVATE_PATHS` 產生 `robots.txt` 的排除規則。

隱藏網址只能降低被一般訪客發現的機率，不能視為真正的存取控制。不要在這些頁面或 JSON 放置密碼、API secret、service-account private key 或其他敏感資料。

## 4. 前端資源

### 4.1 CSS

| 檔案 | 用途 |
|---|---|
| `assets/css/styles.css` | 全站主樣式：layout、header/nav、cards、buttons、publication actions、share menu、responsive、footer、分析元件共用外觀。 |
| `assets/css/research.css` | Research 頁的研究領域、卡片、featured publications 與專屬響應式樣式。 |
| `assets/css/openalex-metrics.css` | OpenAlex metrics 元件樣式；與 `openalex-metrics.js` 搭配。 |
| `assets/css/international-collaboration.css` | Publication Insights 國際合作摘要、篩選器、狀態標籤、圖表與查核表的響應式樣式。 |
| `assets/css/author-list.css` | 沿用後台面板樣式，設定覆蓋率、固定表頭與姓名欄、橫向捲動和欄名選單。 |

### 4.2 JavaScript

| 檔案 | 用途與不能遺失的功能 |
|---|---|
| `assets/js/app.js` | 全站核心：載入 JSON、導覽列、首頁／About／Publications／Patents／Projects 渲染、年份統計、publication filter、OA 與引用按鈕、Web Share／copy link、GA4 interaction event、footer 版本與更新日期。 |
| `assets/js/research.js` | 載入研究領域與 publication 資料，產生 research cards、代表論文與研究主題內容。 |
| `assets/js/openalex-metrics.js` | 讀取作者層級 OpenAlex metrics，顯示 citations、h-index、i10-index 與更新狀態。 |
| `assets/js/openalex-publications.js` | 將每篇論文對應 OpenAlex work、citation count 與連結；需避免與 HTML/server-generated 按鈕重複渲染。 |
| `assets/js/international-collaboration-insights.js` | 只讀取每篇已保存的 `internationalCollaboration` 判定，產生摘要、年度趨勢、合作國家／機構、影響力比較及可下載逐篇查核表。 |
| `assets/js/publication-author-identity.js` | 依作者 ID、Unicode 姓名與別名對應每篇作者。Publication Insights 用於 Pending 表和合作網路。作者卡和後台列表共用 `collaborationCounts()`。 |
| `assets/js/author-list.js` | 從 `AuthorCards.ready` 取得作者與計數，產生覆蓋率及列表。CSV 依畫面篩選和排序後的資料產生。 |

`app.js` 在同一頁共用 `authors.json`、`publications.json`、`patents.json` 的讀取結果。一般頁面按需載入作者對應模組，作者列表和 Publication Insights 直接引用它。列表頁透過 `data-author-cards-only` 啟用作者卡，保留後台導覽。任一資料來源讀取失敗時，列表提示重新載入並停用匯出。

`scripts/site_navigation.py` defines category paths, labels and the shared desktop/mobile navigation for the SEO, news and patent generators. `scripts/collection_pages.py` builds the category index HTML and filter controls. `build_seo.py` writes a canonical, static list with citation metadata for each category, the category directory and legacy bookmark map, individual detail links and discovery files. The three generators share the list/detail asset version.

`initCollection` scopes publication data to the page’s type before populating filters. Google Scholar reads `publications.json.citationCount`. OpenAlex citations and FWCI, Crossref citations and Mendeley readers use their own verified records. `comparePublications` ranks values across years and breaks ties by newest year. Zero precedes missing data. Only chronological views render year groups. Journal choices use locale-aware collation. `data/conference_series.json` maps exact recorded edition names to stable series IDs, display names and acronyms. The conference year comes from `conference.startDate`.

Checkbox years use repeated `year` query parameters. List links pass the active filters to detail pages. The list history entry stores the clicked record and its viewport offset. A matching same-tab return restores that entry. A direct visit uses the category link and record anchor. Theses render directly without filter controls.

Patent filters apply to enriched document rows before family grouping. Family dates come from matching members. Projects use their full active-year interval and the Asia/Taipei calendar date for status, with recorded status as fallback. Cards and filters share the status calculation and date rollover. Funding comparisons use reported NT dollar amounts; cards identify total funding separately from current-period funding. Regression tests cover sorting, filters, date boundaries and generated pages.

### 4.3 圖片與 PWA 資源

| 路徑 | 用途 |
|---|---|
| `assets/images/profile.webp` | 網頁顯示用個人照片。 |
| `assets/images/profile.jpg` | 其他頁面／metadata 可用的 JPEG 個人照片。 |
| `assets/images/og-profile.jpg` | Open Graph／社群分享預覽圖。 |
| `assets/images/apple-touch-icon.png` | iOS 加入主畫面 icon。 |
| `assets/images/favicon.svg` | 瀏覽器 favicon。 |
| `site.webmanifest` | PWA／瀏覽器安裝與 icon metadata。 |
| `.nojekyll` | 告知 GitHub Pages 不要用 Jekyll 處理，直接發布靜態檔。 |

## 5. Graphical Abstract 資料夾

`GA/` 儲存論文 Graphical Abstract。檔名原則是將 DOI 中 `/` 改成 `_`，例如：

- `GA/10.1039_D3CC04699K.png`
- `GA/10.1016_j.solener.2026.114430.png`
- `GA/10.1016_j.mtener.2026.102359.png`
- `GA/10.1016_j.seppur.2025.134157.png`

實際顯示路徑以 `data/publications.json` 的 `graphicalAbstract` 為準。新增、改名或刪除 GA 時，必須同步更新該欄位、`graphicalAbstractAlt`、個別論文頁與 Content completeness 統計。若出版社確實沒有 GA，應在 `contentStatus` 中標記已查核狀態，不能只留空而一直被列為 missing。

## 6. JSON 資料檔與資料擁有權

### 6.1 人工維護的核心內容

| 檔案 | 結構／用途 | 主要消費者 |
|---|---|---|
| `data/authors.json` | 作者姓名、別名、個人資料、單位與外部連結。以 `id` 區分作者，保留人工核對的資料。 | `app.js` 的 `AuthorCards`、Publication Insights、論文與專利頁面產生器、作者和發明人同步腳本 |
| `data/publications.json` | 學術成果的單一資料源。除出版與作者欄位外，每筆保存 `internationalCollaboration` 狀態、國家、合作機構、證據、信心、人工鎖定與輸入指紋。 | Publications、Research、首頁、個別論文頁、Insights、所有 citation/OA 更新 scripts、SEO build |
| `data/publication_taxonomy.json` | category labels、theme options 與每篇 publication 分類 mapping。 | Publications filter、分類一致性 |
| `data/patents.json` | 專利文件的中英文名稱、發明人、權利人、國別、號碼、階段、日期及連結。 | Patents、首頁統計 |
| `data/patent_families.json` | 每個專利家族及其文件清單。 | Patents、首頁家族數 |
| `data/projects.json` | 計畫的中英文標題、機構、編號、期間、角色、範圍、連結與已確認經費。 | Projects、首頁統計 |
| `data/awards.json` | 獎項的中英文標題、機構、獲獎人、作品、日期、類別與連結。 | About/Awards、首頁統計 |
| `data/industry_experience.json` | 新日光與聯合再生的合併任職期間。`startMonth` 與 `endMonth` 採 `YYYY-MM`。 | 首頁業界年資與 About 任職期間 |
| `data/review_activity.json` | 每本審稿期刊一筆，記錄完整刊名 `journal`、電子 ISSN `issn`、本機圖檔 `logo` 與查核來源 `source`。 | `build_seo.py` 產生 About 的 Review Activity |
| `data/research_areas.json` | Research 頁的研究領域、內容與代表論文設定。 | `research.js` |
| `data/site_meta.json` | 網站 version、lastUpdated 與 notes。 | footer、SEO build |

#### About 審稿期刊

維護清單時，先按 [ORCID 公開審稿紀錄](https://pub.orcid.org/v3.0/0000-0003-4484-3117/peer-reviews) 的 `review-group-id` 核對 ISSN。Web of Science 補列的期刊依本人提供的名單手動維護。兩者都存入 `data/review_activity.json`，與出版品使用的 `journals.json` 分開。

`build-seo.yml` 監看清單異動。`scripts/build_seo.py` 離線依 ISSN 去重，按刊名字母排序，只替換 `about.html` 的 `REVIEW_ACTIVITY_START` 與 `REVIEW_ACTIVITY_END` 之間的卡片。卡片在 `.profile-grid` 內橫跨兩欄。圖檔存放在 `assets/images/institutions/`，Energies 沿用 Guest Editor 的原圖。選填的 `logoTrimRight` 是右側透明留白占圖寬的百分比，供 CSS 置中圖案，原檔保持不變。

### 6.2 自動或半自動更新的 metrics

| 檔案 | 資料內容 | 產生程式／來源 |
|---|---|---|
| `data/scholar_metrics.json` | Google Scholar 作者層級 citations、h-index、i10-index、來源與成功快照時間。 | `update_google_scholar_citation_history.py`；同一份已驗證 SerpAPI author 快照 |
| `data/google_scholar_citation_history.json` | Google Scholar 年度引用歷史與總指標；也是首頁指標的快照來源。 | `update_google_scholar_citation_history.py`；既有 SerpAPI author 查詢 |
| `data/openalex_metrics.json` | OpenAlex 作者層級 citations、h-index、i10-index。 | `update_openalex_stats.py`；OpenAlex author `A5007707999` |
| `data/openalex_publication_metrics.json` | DOI 對應 OpenAlex work、每篇 cited-by count、verified/not-found 狀態。 | `update_openalex_publications.py` |
| `data/openalex_citation_history.json` | 依年份彙整 OpenAlex 引用、validation difference、無法分配與排除資料；每篇 work 另含僅保留 DOI 的 citing articles（標題、作者、期刊、年卷期頁碼與 DOI URL）。 | `update_openalex_citation_history.py` |
| `data/crossref_publication_metrics.json` | DOI 對應 Crossref `is-referenced-by-count` 與驗證狀態。 | `update_crossref_publications.py` |
| `data/mendeley_metrics.json` | 每篇 DOI 的 Mendeley readers、catalogue 連結、fresh/stale/not-found/error 狀態。 | `update_mendeley.py`；Mendeley API |
| `data/unpaywall.json` | DOI 對應合法 OA 狀態、best OA location 與 PDF URL。 | `update_unpaywall.py`；Unpaywall API |
| `data/journals.json` | 期刊、ISSN、publisher、JIF、5-year IF、JCR quartile、category、來源政策與更新時間。 | `update_journals.py`；JCR/公開來源與既有資料 |
| `assets/data/ga-summary.json` | GA4 page views、users、sessions、country/device/page、`trafficSources` 與自訂互動事件摘要；`trafficSources` 保存 `sessionSource`、`sessionMedium`、sessions 及 active users。 | `export_ga4_summary.py`；GA4 Data API |

`data/README_KEEP_EXISTING_JSON.txt` 是資料保留提醒，更新 ZIP 或合併檔案時不可誤刪既有 JSON。

### 6.3 Google Scholar 首頁快照

`update_google_scholar_citation_history.py` 沿用一次既有 SerpAPI author 查詢。回應與快照必須對應 `ZYbNQb8AAAAJ`，並通過來源、完整指標、年度資料與帶時區時間戳記的檢查，才寫入 history JSON。相同快照的 `totalCitations` 對應首頁的 `citations`，`hIndex`、`i10Index`、`source`、profile 資料及 `lastSuccessfulUpdate` 一起寫入 `scholar_metrics.json`。JSON 採 temporary file 加 atomic replace，避免讀到部分欄位。

較舊的快照或同一時間戳記卻有不同數值的快照會被拒絕。API 失敗、作者不符或資料不完整時，保留前次成功的指標與日期；`update-scholar.yml` 以 warning 和 job summary 明確標示本次未更新。手動診斷用的 `update-citation-histories.yml` 也提交同步後的首頁 metrics。

`update_scholar.py` 的一般執行只維護逐篇 Scholar 引用與連結，不寫入首頁 metrics。`python scripts/update_scholar.py --sync-profile-from-history` 可離線驗證保存的 history 並修復首頁 JSON，保留該快照的原始成功日期，不發出任何網路請求或修改逐篇資料。OpenAlex 沿用自己的資料檔與流程。

`app.js` 的 `applyScholarMetrics` 在更新 DOM 前檢查完整數值、Scholar 來源、profile 與日期，並拒絕倒退或衝突的快照；首頁三項指標和頁尾日期同步更新。`tests/test_scholar_profile_sync.py` 與 `tests/scholar_metrics.test.js` 以離線資料驗證新舊快照、錯誤作者、不完整資料、API 失敗及整組顯示。

### 6.4 首頁統計、年度表與頁尾

`build_seo.py` 先產生新聞與出版分類頁，更新 `site_meta.json` 的建置日期及出版統計，保留檔案內的版本號。最後由 `build_site_metrics.py` 同步首頁、About 和所有含 `.update-block` 的頁尾。單獨執行 `python scripts/build_site_metrics.py` 只改 HTML，沿用已存的網站日期。兩種建置方式都不查詢外部服務。

首頁的核心篇數和年度表共用 `analytics.coreJournalCount` 為真的紀錄。年度表從首篇列到末篇，缺年填 0。圖表容器為空時，CSS 顯示這張表。圖表載入後，螢幕閱讀器仍可讀到表格。成果總數沿用 `publication_scope.is_research_publication`。首頁的兩個獎項數和 About 的獎項總數都來自 `awards.json`。

Scholar 與 OpenAlex 讀取各自的作者指標。Crossref 只加總 `verified` 紀錄的非負整數引用數，並以同一組數字算 h-index 和 i10-index。Mendeley 使用 `totalReaders`。頁尾的 Scholar 日期取自 `lastSuccessfulUpdate`，換算為台北時間。`app.js` 與 `openalex-metrics.js` 繼續在瀏覽器讀取 JSON。網路讀取失敗時保留 HTML 的數值。

## 7. Python scripts

| 檔案 | 功能 | 重要輸入 → 輸出 |
|---|---|---|
| `scripts/build_site_metrics.py` | 產生靜態指標、核心期刊年度表、業界年資與共用頁尾。 | 各項成果、引用、讀者、任職期間與網站資料 → HTML |
| `scripts/build_seo.py` | 全站產生器：統一 GA4、canonical、Open Graph、Twitter、Person/ScholarlyArticle/ItemList JSON-LD、citation meta；產生／更新 publication 個別頁、OpenAlex 靜態逐年圖表與 DOI citing-article 清單、`sitemap.xml`、`robots.txt`、`llms.txt` 與部分 HTML。 | `publications.json` + metrics/OA/site meta → HTML 與 SEO 檔 |
| `scripts/validate_publications.py` | 學術成果資料與 generated detail page 的單一 validator；依 `publicationType` 分流 research-publication 與 thesis HTML 規則，並對未支援類型明確失敗。 | `publications.json` + taxonomy + `publications/*.html` → validation report |
| `scripts/update_scholar.py` | 一般執行更新逐篇 Scholar 引用／連結；`--sync-profile-from-history` 離線修復首頁 metrics。 | Scholar HTML → `publications.json`；保存的 history → `scholar_metrics.json` |
| `scripts/update_google_scholar_citation_history.py` | 以同一次 SerpAPI 回應驗證並同步 Scholar 年度歷史與首頁總指標。 | SerpAPI author → Scholar history 與 metrics JSON |
| `scripts/update_openalex_stats.py` | 更新 OpenAlex 作者總 citations、h-index、i10-index。 | OpenAlex author API → `openalex_metrics.json` |
| `scripts/update_openalex_publications.py` | 逐 DOI 對應 OpenAlex work 並驗證 citation 數與 URL。 | publications + OpenAlex API → publication metrics JSON |
| `scripts/update_openalex_citation_history.py` | 以 cursor 取回各篇全部 citing works，整理逐年 citation histories，排除不合理年份，並建立去重後的 DOI citing-article 清單；寫入採 atomic replace，失敗不覆蓋舊檔。 | publications/OpenAlex metrics/API → history JSON |
| `scripts/update_crossref_publications.py` | 逐 DOI 查 Crossref metadata 與 citation count。 | publications + Crossref API → Crossref metrics JSON |
| `scripts/update_mendeley.py` | 逐 DOI 查 reader count 與 catalogue URL，處理 token、重試、stale/error。 | publications + Mendeley credentials/API → Mendeley JSON |
| `scripts/test_mendeley_api.py` | 診斷 Mendeley API credentials、token 與 DOI lookup，不修改正式資料。 | repository secrets/API → console test report |
| `scripts/update_unpaywall.py` | 查 OA 狀態並選擇可公開使用的 PDF landing/PDF URL。 | publications + Unpaywall API → `unpaywall.json` |
| `scripts/update_journals.py` | 大型期刊資料更新器；彙整期刊識別、JCR profile、IF、quartile、來源與保留政策。 | publications + journal sources + existing JSON → `journals.json` |
| `scripts/update_publication_authorships.py` | 更新作者／地址後立即計算並保存國際合作；人工鎖定 affiliation 與 collaboration 不受 OpenAlex/Crossref 覆蓋；`--collaboration-only` 可離線重算未鎖定資料。 | publications + Europe PMC/Crossref/OpenAlex/出版社 metadata → `publications.json` |
| `scripts/export_ga4_summary.py` | 透過 GA4 Data API 匯出網站與互動事件摘要；另以 `sessionSource` 與 `sessionMedium` 匯出依 sessions 排序的 Top traffic sources；敏感憑證只由 GitHub Secrets／環境變數提供。 | GA4 property/credentials → `assets/data/ga-summary.json` |
| `scripts/wait_for_pages_deployment.py` | 等待 GA4 data commit 的 Pages 部署；同時查核 Pages build 與該 SHA 的內建 Pages workflow，容許取消的重複執行由另一筆部署取代，只有部署成功才通過。 | data commit SHA + GitHub API → 部署成功或逾時失敗 |
| `scripts/requirements.txt` | citation/OA scripts 的 Python dependencies。 | pip install 用 |
| `requirements-ga4.txt` | GA4 export 專用 dependencies。 | pip install 用 |

`scripts/__pycache__/update_openalex_publications.cpython-313.pyc` 是 Python cache，不是原始碼也不應作為部署依賴；後續可在安全確認後移出版本控制並由 `.gitignore` 排除。

## 8. GitHub Actions 自動化

所有 cron 使用 UTC；台灣時間為 UTC+8。workflow 具有 `contents: write` 者會將更新結果直接 commit 回 `main`。

| Workflow | 觸發時間 | 執行內容 | 主要輸出 |
|---|---|---|---|
| `build-seo.yml` | 相關資料／generator push＋手動 | 執行 SEO 與專利產生器，核對已產生的數字、年度表、頁尾和學術資料 | 公開頁與 SEO |
| `update-openalex-stats.yml` | 每日 02:17 UTC（台灣 10:17）＋手動 | 作者與逐篇 OpenAlex metrics | `openalex_metrics.json`、`openalex_publication_metrics.json` |
| `update-crossref.yml` | 每週一 02:37 UTC（台灣 10:37）＋手動 | 更新 Crossref、重建 SEO/論文頁 | Crossref JSON、publication HTML、SEO files |
| `update-scholar.yml` | 每週一 04:00 UTC（台灣 12:00）＋手動 | 更新 Scholar 總指標、OpenAlex 逐篇 metrics／逐年 histories／DOI citing lists，並在同一 job 重建靜態 publication pages | Scholar/OpenAlex JSON、`publications.json`、publication HTML、SEO files |
| `update-mendeley.yml` | 每週一 04:20 UTC（台灣 12:20）＋手動 | 更新讀者數並執行 SEO 建置 | Mendeley JSON、首頁、論文頁與 SEO 檔案 |
| `update-unpaywall.yml` | 每週日 18:00 UTC（週一台灣 02:00）＋手動 | 更新 OA links | Unpaywall JSON |
| `update-citation-histories.yml` | 僅手動 | 診斷或重跑 Scholar 和 OpenAlex 年度引用更新 | 兩個 history JSON、同快照的 `scholar_metrics.json`、首頁與頁尾 |
| `update-ga4-summary.yml` | 每日 01:20 UTC（台灣 09:20）＋手動 | 匯出 GA4 summary；若資料有變更，commit / push 後主動要求 GitHub Pages rebuild，並等待 Pages 部署的 commit 等於 GA4 data commit | `assets/data/ga-summary.json`、對應 GitHub Pages build |
| `update-journals.yml` | 每月 1 日 03:17 UTC（台灣 11:17）＋手動 | 更新 journal/JCR metadata | `journals.json` |
| `test-mendeley-api.yml` | 手動 | 只做 Mendeley API 診斷 | 不提交正式資料 |

重要維護規則：只要某個 workflow 更新的 JSON 會影響靜態生成的 publication 頁，就必須在同一 workflow 執行 `build_seo.py` 並把所有生成檔加入 `git add`；否則 JSON 與 HTML 會不同步。

使用 `GITHUB_TOKEN` 推送的提交不會再次觸發 push workflow。Scholar、Crossref、Mendeley 和作者資料更新會在同一個工作中建置並提交相關 HTML。GRB 與手動引用歷史更新直接執行 `build_site_metrics.py`，連同資料一起提交。OpenAlex 沿用明確呼叫 `build-seo.yml` 的流程。SEO 的 bot 檢查只套用於 push，保留 `workflow_dispatch`。

`update-ga4-summary.yml` 的完成條件不只是在 repository 產生 bot commit。當 `assets/data/ga-summary.json` 有變更時，commit step 會輸出實際包含新 JSON 的 commit SHA；workflow 使用內建 `github.token` 與 `contents: write`、`pages: write`、`actions: read` 權限呼叫 `POST /repos/{owner}/{repo}/pages/builds`，再執行 `scripts/wait_for_pages_deployment.py`。檢查器每 5 秒輪詢，最多等待 180 秒；只有相同 data commit 的 Pages build 為 `built`，或 `dynamic/pages/pages-build-deployment` 執行整體為 `completed/success` 才通過。若重複的 Pages 執行被取消並暫時回報 `errored`，會繼續等候同 SHA 的替代部署，避免誤報失敗；其他 workflow 或其他 SHA 的成功不計入。持續失敗、取消或無部署結果都會逾時失敗並列出最後狀態；API 存取錯誤仍直接失敗。`tests/test_pages_deployment.py` 以離線狀態序列驗證取消／替代競速、SHA 與 workflow 篩選、真正失敗及逾時。

## 9. SEO、搜尋引擎與 AI 可讀性

| 檔案／功能 | 用途 |
|---|---|
| `sitemap.xml` | 列出應被搜尋引擎索引的主頁與各 publication 個別頁。 |
| `robots.txt` | 允許／限制 crawler，並指向 sitemap。 |
| `llms.txt` | 提供網站與學術成果的文字索引，改善 AI crawler 理解。 |
| HTML canonical | 避免同頁多網址造成重複內容。 |
| Open Graph／Twitter metadata | 社群分享標題、描述與圖片。 |
| Person JSON-LD | 作者身份、任職、研究主題、Scholar、ORCID、Scopus、WoS、OpenAlex 等 sameAs。 |
| ScholarlyArticle JSON-LD | 每篇論文的 title、authors、journal、DOI、publication date、citation 等結構化資料。 |
| `citation_*` meta | Google Scholar 等學術 crawler 可讀 metadata。 |
| `google3c47e58680c26ffa.html` | Google Search Console 網站所有權驗證檔，不可改名或刪除。 |

`scripts/build_seo.py` 是上述 metadata 的主要來源。不要只手動改生成後的 publication HTML；下次 build 會覆蓋。應先修改 JSON 或 generator，再重新生成。

## 10. 外部服務與連結規則

| 服務 | 用途 | 連結／識別資訊 |
|---|---|---|
| DOI | 出版社永久識別 | `https://doi.org/<DOI>` |
| Google Scholar | 作者總 metrics、逐篇 citation/search/cited-by | 作者 profile ID `ZYbNQb8AAAAJ`；逐篇優先使用已驗證 `scholarCitedByUrl`，否則用 title query |
| OpenAlex | 作者與逐篇 citations | author `A5007707999`；逐篇使用實際 work URL |
| Crossref | DOI metadata 與 `is-referenced-by-count` | 顯示按鈕必須指向可用的 DOI／Crossref work/search URL，不可拼成錯誤 API 頁 |
| Mendeley | reader count 與 catalogue | 優先使用 API 回傳的 catalogue URL |
| Unpaywall | 合法 Open Access PDF | 只在有可用 OA location 時顯示 Open Access PDF |
| Web of Science | 作者／論文搜尋入口 | 沒有 API 數值時可提供搜尋按鈕，但不可假造 citation count |
| ORCID | 作者識別 | `https://orcid.org/0000-0003-4484-3117` |
| GA4 | 流量與 interaction events | measurement ID `G-G82XWMCJDE`；credentials 不得寫入 repository |
| D3.js | Publication Insights 圖表 | 由 CDN 載入；需測試 CDN 無法載入時的狀態提示 |
| Google Fonts | Source Serif 4、Inter、Noto Sans TC | 外部 fonts CDN |

論文按鈕顯示格式應統一為：`DOI ↗`、`N Google Scholar citation(s) ↗`、`N OpenAlex citation(s) ↗`、`N Crossref citation(s) ↗`、`N Mendeley reader(s) ↗`。單複數要正確，沒有可靠數值時不要顯示假的 `0`。

## 11. 說明與歷史文件

| 檔案 | 內容 |
|---|---|
| `README.md` | repository 基本說明。 |
| `WEBSITE_REQUIREMENTS.md` | 使用者對網站內容、維護方式與功能的持續需求；更新網站前必讀。 |
| `RESEARCH_UPDATE_README.md` | Research 區更新說明。 |
| `OPENALEX_STATS_SETUP.md` | OpenAlex 作者 metrics 設定。 |
| `OPENALEX_PUBLICATION_CITATIONS_SETUP.md` | OpenAlex 逐篇 citation 設定。 |
| `UNPAYWALL_SHARE_SETUP.md` | Unpaywall 與 share 功能設定。 |
| `BEMS_GA4_SETUP.md` | BEMS／GA4 設定。 |
| `README_v22.txt`、`README_v23.txt` | v22/v23 版本說明。 |
| `V20_CHANGELOG.md`、`V21_CHANGELOG.md`、`V23_CHANGELOG.md` | 各版本變更紀錄。 |

本文件描述「目前架構」，changelog 描述「歷史變更」，`WEBSITE_REQUIREMENTS.md` 描述「必須持續遵守的需求」；三者用途不同，不應互相取代。

## 12. 每次更新必做的功能回歸檢查

### 12.1 資料與生成一致性

- [ ] JSON 全部能被正確解析，沒有 trailing comma、錯誤 encoding 或重複 key。
- [ ] `publications.json` 的 DOI 不重複；每篇 DOI 都有唯一 slug 與個別 HTML。
- [ ] Publication 數量、首頁統計、publication 列表、個別頁與 sitemap 數量一致。
- [ ] Patent、Project、Award 的首頁數字與 JSON 筆數一致。
- [ ] 修改 generator 或 metrics 後已執行 `scripts/build_seo.py`，且沒有未預期的生成差異。
- [ ] `site_meta.json` 的 version／lastUpdated 與 footer 顯示同步。
- [ ] 新增／移除檔案後已更新本文件的檔案表、數量與依賴說明。

### 12.2 導覽與頁面

- [ ] `index.html` 五個主導覽均可開啟正確頁面。
- [ ] 行動版 Menu 可展開、關閉，ARIA `expanded` 狀態正確。
- [ ] 舊入口 `experience.html`、`education.html`、`awards.html` 正確導向 About anchors。
- [ ] 每篇 publication 頁的 `Return to publications` 回到正確 publication anchor。
- [ ] `404.html` 能引導使用者回首頁。
- [ ] 隱藏 Insights 頁仍可直接開啟，但未出現在公開主導覽／sitemap（除非需求改變）。

### 12.3 Publications 核心功能

- [ ] 年份／研究主題 filter 可用，切換後筆數與 URL anchor 正確。
- [ ] 每篇 publication 從列表可開啟個別頁。
- [ ] Publications 列表與自動產生的單篇頁面都保留可點擊作者姓名；作者資料完成載入後才可重繪作者列，避免載入競速把作者按鈕覆寫為純文字。
- [ ] DOI 連結實際開啟該 DOI。
- [ ] Google Scholar、OpenAlex、Crossref、Mendeley 的數字、名稱、單複數與按鈕格式一致。
- [ ] OpenAlex 按鈕不重複出現。
- [ ] OpenAlex 引用數大於 0 的個別頁都含靜態 `Citations by year` 圖表、以數字 `0` 顯示零引用年份，並提供可讀的年度資料表；OpenAlex 引用數為 0 時不顯示此區塊。
- [ ] `Articles citing this work` 僅列出有 DOI 的 OpenAlex citing works，數量與 JSON 一致，DOI URL 可開啟；OpenAlex 引用數為 0 時不顯示此區塊。
- [ ] citing-article `ItemList`／`ScholarlyArticle` JSON-LD 與頁面可見清單一致，內容不是依賴 JavaScript 後載入。
- [ ] Crossref 不是錯誤 API response 頁，且逐篇抽樣點擊驗證。
- [ ] Web of Science 未使用 API 時只顯示搜尋連結，不顯示未驗證數字。
- [ ] OA PDF 只在 Unpaywall／出版社確認為合法 OA 時顯示，且連結不是 404／登入錯誤頁。
- [ ] Abstract、Highlights、Graphical Abstract、Keywords 依指定順序顯示；查核為不存在者不列入 missing。
- [ ] GA 圖存在、alt text 正確、行動版不超出畫面。
- [ ] Share menu、Copy link、Email、LinkedIn 與原生 Web Share 正常。

### 12.4 Citation 與 Insights

- [ ] 首頁 Google Scholar／OpenAlex citations、h-index、i10-index 顯示來源清楚且沒有同一指標重複。
- [ ] Publication Insights 所有 JSON 成功載入；錯誤時有可理解的 status message。
- [ ] Publications 與 Citations 混合圖使用雙 Y 軸或適合的獨立尺度，publication 不會因 citation 數量級而看不見。
- [ ] 圖表線圖／長條圖切換、legend、tooltip、下載 PNG/CSV 功能可用。
- [ ] Google Scholar／OpenAlex／Crossref 比較使用相同 DOI 集合與清楚的更新日期。
- [ ] Missing Abstract／Highlights／GA／Keywords 統計與 `contentStatus` 規則一致。

### 12.5 Analytics 與事件追蹤

- [ ] GA4 tag 在公開頁與所有新 publication 頁只載入一次。
- [ ] DOI、OA PDF、Google Scholar、OpenAlex、Crossref、ORCID、Email、CV、Share、Patent clicks 都送出預期 event。
- [ ] `export_ga4_summary.py` 查詢的 event name 與 `app.js` 實際送出的完全一致。
- [ ] `website-insight-ea929558.html` 能顯示每種事件；無資料時顯示 0／無資料狀態而非 JavaScript error。
- [ ] repository、HTML、JSON 與 log 中沒有 GA service-account JSON/private key。

### 12.6 SEO 與品質

- [ ] canonical、OG URL、JSON-LD URL 全部使用正式 `https://weihaochiu.github.io/`。
- [ ] 每頁 title/description 唯一且內容正確；publication 頁包含 `citation_*` metadata。
- [ ] `sitemap.xml` 只列有效可索引頁，`robots.txt` 指向正確 sitemap。
- [ ] `llms.txt` 與網站的 publication／profile 資訊同步。
- [ ] Google verification file 保留。
- [ ] 內部相對連結、圖片、CSS、JS、JSON 全部無 404。
- [ ] 外部重要連結至少抽樣測試 DOI、OA、Scholar、OpenAlex、Crossref、Mendeley、ORCID、Scopus、WoS。
- [ ] 桌面與手機寬度均檢查 layout，並確認鍵盤可操作與基本 accessibility。

## 13. 標準更新流程

1. 先讀 `WEBSITE_REQUIREMENTS.md` 與本文件，確認既有需求及影響範圍。
2. 從最新版 `main` 開始，不使用舊 ZIP 覆蓋新 repository。
3. 修改「真正的資料源」：內容優先改 JSON，生成規則改 Python，互動改 JS，外觀改 CSS；避免只手改生成頁。
4. 若改動 publications、metrics、SEO 或 link rendering，執行 `scripts/build_seo.py`。
5. 執行 JSON parse、Python syntax、內部連結與重複 DOI／重複按鈕檢查。
6. 依第 12 節測試受影響功能，並抽樣測試不應受影響的核心功能。
7. 更新 `data/site_meta.json`、適用的 changelog、`WEBSITE_REQUIREMENTS.md`（若需求改變）與本文件。
8. 比對 Git diff，確認沒有把 secrets、cache、臨時檔或無關檔案提交。
9. 交付時列出實際修改檔；若提供下載檔，即使只有一個檔案，也必須包成 ZIP。

## 14. 檔案完整清單

### Root

`.nojekyll`、`404.html`、`about.html`、`actions-monitor-4d8c7a.html`、`author-list-4d8c7a.html`、`awards.html`、`bems-fe5049fb.html`、`education.html`、`experience.html`、`google3c47e58680c26ffa.html`、`index.html`、`llms.txt`、`patents.html`、`projects.html`、`publication-insights-4d8c7a.html`、`publications.html`、`research.html`、`robots.txt`、`site.webmanifest`、`sitemap.xml`、`website-insight-ea929558.html`。

說明文件：`README.md`、`README_v22.txt`、`README_v23.txt`、`BEMS_GA4_SETUP.md`、`OPENALEX_PUBLICATION_CITATIONS_SETUP.md`、`OPENALEX_STATS_SETUP.md`、`RESEARCH_UPDATE_README.md`、`UNPAYWALL_SHARE_SETUP.md`、`V20_CHANGELOG.md`、`V21_CHANGELOG.md`、`V23_CHANGELOG.md`、`WEBSITE_REQUIREMENTS.md`、本文件 `WEBSITE_ARCHITECTURE.md`。

### `.github/workflows/`

`build-seo.yml`、`check-academic-monitor.yml`、`run-all-workflows.yml`、`test-mendeley-api.yml`、`update-actions-summary.yml`、`update-grb-projects.yml`、`update-patent-metadata.yml`、`update-citation-histories.yml`、`update-crossref.yml`、`update-ga4-summary.yml`、`update-journals.yml`、`update-mendeley.yml`、`update-openalex-stats.yml`、`update-publication-authorships.yml`、`update-scholar.yml`、`update-unpaywall.yml`。

### `assets/`

- CSS 包含 `assets/css/styles.css`、`assets/css/research.css`、`assets/css/openalex-metrics.css`、`assets/css/academic-monitor.css`、`assets/css/author-list.css`。
- JavaScript 包含 `assets/js/app.js`、`assets/js/research.js`、`assets/js/openalex-metrics.js`、`assets/js/openalex-publications.js`、`assets/js/academic-monitor.js`、`assets/js/publication-author-identity.js`、`assets/js/author-list.js`。
- Data：`assets/data/ga-summary.json`
- Images：`assets/images/profile.webp`、`assets/images/profile.jpg`、`assets/images/og-profile.jpg`、`assets/images/apple-touch-icon.png`、`assets/images/favicon.svg`

### `data/`

`README_KEEP_EXISTING_JSON.txt`、`authors.json`、`awards.json`、`industry_experience.json`、`patent_families.json`、`crossref_publication_metrics.json`、`google_scholar_citation_history.json`、`journals.json`、`mendeley_metrics.json`、`openalex_citation_history.json`、`openalex_metrics.json`、`openalex_publication_metrics.json`、`patents.json`、`projects.json`、`publication_taxonomy.json`、`publications.json`、`research_areas.json`、`review_activity.json`、`scholar_metrics.json`、`site_meta.json`、`unpaywall.json`。

### `scripts/`

`build_seo.py`、`build_site_metrics.py`、`build_patent_pages.py`、`validate_publications.py`、`export_ga4_summary.py`、`wait_for_pages_deployment.py`、`requirements.txt`、`test_mendeley_api.py`、`update_crossref_publications.py`、`update_google_scholar_citation_history.py`、`update_journals.py`、`update_mendeley.py`、`update_openalex_citation_history.py`、`update_openalex_publications.py`、`update_openalex_stats.py`、`update_scholar.py`、`update_unpaywall.py`，以及非必要 cache `__pycache__/update_openalex_publications.cpython-313.pyc`。

### `tests/`

`test_site_metrics.py` 直接比對磁碟上的 HTML 和 JSON，另用臨時資料測試年份延伸、零篇年份、跨日與略過更新的快照。

`test_review_activity.py` 檢查 About 審稿清單、圖檔、排序、ISSN 去重與重建結果。

`test_generated_publication_validation.py` 覆蓋 research-publication、thesis、affiliation、author-role 與未知 scholarly output type 的 generated-page regression cases。

`test_pages_deployment.py` 覆蓋 GA4 Pages 部署的取消／替代競速、相同 commit 的成功確認、錯誤 SHA／workflow 排除與失敗／逾時處理。

### `publications/`

目前 38 個學術成果個別頁（37 篇核心國際期刊論文＋1 篇中文期刊論文）：

新增中文期刊頁：`10-29803-ce-202108-68-4-0006.html`。

`10-1002-adfm-202306367.html`、`10-1002-advs-202410666.html`、`10-1002-asia-202300681.html`、`10-1002-asia-202500719.html`、`10-1002-asia-70245.html`、`10-1002-solr-202300988.html`、`10-1002-solr-202500538.html`、`10-1016-j-cej-2021-131609.html`、`10-1016-j-cej-2022-139926.html`、`10-1016-j-cej-2024-153974.html`、`10-1016-j-cej-2026-177494.html`、`10-1016-j-electacta-2010-07-061.html`、`10-1016-j-jece-2023-111741.html`、`10-1016-j-jpowsour-2010-12-063.html`、`10-1016-j-jpowsour-2011-06-049.html`、`10-1016-j-jpowsour-2012-05-079.html`、`10-1016-j-jpowsour-2012-12-094.html`、`10-1016-j-jpowsour-2023-233496.html`、`10-1016-j-jpowsour-2025-239216.html`、`10-1016-j-mtchem-2024-102329.html`、`10-1016-j-mtener-2026-102359.html`、`10-1016-j-optcom-2004-10-003.html`、`10-1016-j-orgel-2023-106847.html`、`10-1016-j-seppur-2025-134157.html`、`10-1016-j-solener-2026-114430.html`、`10-1016-j-solmat-2009-07-017.html`、`10-1016-j-solmat-2025-114015.html`、`10-1016-j-tsf-2009-11-058.html`、`10-1021-jp805239k.html`、`10-1039-b902595m.html`、`10-1039-c0jm04099a.html`、`10-1039-d3cc04699k.html`、`10-3390-nano11061607.html`、`10-3390-nano11082125.html`、`10-3390-nano12152651.html`、`10-3390-polym13234246.html`、`10-3390-polym14081580.html`。

這些頁面原則上全部由 `scripts/build_seo.py` 管理。新增成果時優先以穩定 `id` 產生 slug（有 DOI 時 `id` 通常為正規化 DOI），重新 build，並確認舊頁沒有殘留、重複或漏列。

### 學術成果類型與統計範圍（2026-08-03）

- `data/publications.json` 統一保存國際期刊、中文期刊、會議論文、其他及待分類成果。
- `data/publication_taxonomy.json` 的 `publicationTypes` 定義顯示順序、標籤、預設 analytics 範圍與內容完整度要求。
- `assets/js/app.js` 依 `publicationType` 產生前台 section；搜尋、年份、研究主題與類型篩選可交叉使用。
- `publication-insights-4d8c7a.html` 先建立 all outputs、core publications 與 journal-metric publications 三個集合，再供各圖表使用。
- `scripts/check_publications.py` 從 Crossref／ORCID type、語言與中日韓文字判定建議類型；資料不足必須回傳 `unclassified`，不可猜測。
- `assets/js/academic-monitor.js` 將人工選定的 `selectedPublicationType` 寫入複製結果，與系統建議及是否人工變更一併保存。
- `scripts/validate_publications.py` 驗證唯一 ID、允許的類型、document type 與 analytics 布林值，並阻止非核心成果進入 JCR／IF／FWCI 範圍。

## 15. 本文件的維護規則

以下任一變更發生時，必須在同一批修改中更新本文件：

- 新增、刪除、改名或移動任何 repository 檔案／資料夾。
- 新增或移除頁面、導覽、隱藏分析頁或外部服務。
- 修改 JSON schema、欄位意義、資料擁有者或產生來源。
- 修改 JavaScript 功能、GA4 event name、citation/OA/link 顯示規則。
- 修改 Python script 的輸入、輸出或生成範圍。
- 修改 workflow 的排程、secret、權限、提交檔案或依賴。
- 修改 SEO、structured data、robots、sitemap、llms 或 verification。
- 修改 publication、patent、project、award、GA 的數量或維護規則。

更新完成後，將「本文件盤點日期」改成實際日期，並在 git diff 中確認本文件確實隨功能變更一起更新。

## 16. Theses & Dissertations architecture — 13 August 2026

- Graduate theses remain in the single authoritative `data/publications.json` collection. They use `publicationType: "thesis"` with `documentType: "doctoral-thesis"` or `"masters-thesis"`, stable non-DOI IDs, bilingual thesis metadata, and verified institutional repository URLs.
- `data/publication_taxonomy.json` defines the public `Theses & Dissertations` section. Thesis records appear after research-publication sections and remain searchable by the existing year, type, and keyword controls.
- `analytics.excludeFromResearchAnalytics: true` is the shared exclusion flag. The four existing bibliometric flags (`coreJournalCount`, `journalMetrics`, `fwci`, and `citationMetrics`) must also be `false`. Homepage counts, Publication Insights, citation analytics, authorship analytics, journal/JCR/IF/FWCI analytics, and international-collaboration analytics filter out these records; no arithmetic adjustment such as subtracting two is permitted.
- `scripts/publication_scope.py` is the Python source of truth for analytics inclusion and automation protection. Browser analytics use the same `excludeFromResearchAnalytics !== true` predicate.
- `scripts/build_seo.py` generates `publications/phd-thesis-2011.html` and `publications/ms-thesis-2005.html` from JSON. Thesis detail pages use Schema.org `CreativeWork`, include bilingual titles, abstracts and keywords plus degree metadata, and omit DOI, citation, OpenAlex, Crossref, Mendeley, journal metric and FWCI components.
- Every generated scholarly-output detail page, including both thesis pages, renders known authors through the shared `author_html()` / `publication_authors_html()` path. The resulting `author-trigger` markup is activated by the existing `assets/js/app.js` `AuthorCards` implementation backed by `data/authors.json`; it is not type-specific.
- `authorCardHtml()` shows affiliations, contact details and profile links first. `authorCountsHtml()` then lists co-publications followed by patent documents and families. The optional `affiliations` and `affiliationsZh` arrays describe units listed on a verified publication. Each publication retains its own author order and affiliation references in `data/publications.json`. The SEO build uses the author sync script's Unicode name index so coauthors with only a paper count can open their cards.
- `scripts/validate_publications.py` is also the generated-page validation source of truth used locally and by `update-publication-authorships.yml`. Research publications (`international-journal`, `chinese-journal`, and `conference`) require `publication-authors` plus applicable affiliation/equal-contributor/corresponding-author markup; theses instead require `thesis-detail`, static Basic Information facts, shared author-card markup, and `CreativeWork` JSON-LD. Unhandled types fail explicitly.
- The same SEO build adds thesis URLs to `sitemap.xml` and `llms.txt` while preserving patent URLs and the marked patent section maintained by `scripts/build_patent_pages.py`.
- Thesis records use `metadataSource: "manual_verified"` and `automationProtection.protected: true`. Scholar, OpenAlex, Crossref, Mendeley, Unpaywall and publication-authorship updaters must skip them and must not add a DOI or replace manually verified fields.
- Academic Monitor duplicate detection uses DOI when present, otherwise normalized repository URL and normalized title/year/publication type. A DOI-less thesis already in `data/publications.json` must not recur as a candidate.

## Publication addition — 23 October 2026

- Added `10.1016/j.cej.2026.183177` to `data/publications.json` as an international journal article in Chemical Engineering Journal, volume 549, article 183177. Elsevier supplies the issue date 1 December 2026; Crossref verifies the DOI and ordered list of ten authors. OpenAlex supplies the linked author affiliations and corresponding-author metadata; incomplete equal-contribution and address details remain flagged for review.
- `data/publication_taxonomy.json` assigns the article to RFB / VRFB: Electrodes. The existing Research, homepage and analytics consumers derive their counts from these authoritative files.
- User-provided Abstract, four Highlights and the original graphical abstract are stored in the publication record and `GA/10.1016_j.cej.2026.183177.png`. Unverified publisher keywords remain empty.
- `scripts/build_seo.py` generates `publications/10-1016-j-cej-2026-183177.html`, the publications listing and discovery files. The collection now contains 43 records: 41 research outputs (38 core journal publications) and two protected theses excluded from research analytics.

## Shared Actions write queue — 23 October 2026

- The `website-content-write` queue now includes Mendeley and manual citation histories because both write shared HTML. All eleven workflows use `queue: max` and `cancel-in-progress: false`.
- The shared group continues to serialize repository content writers. Every participant opts into the same queue policy so a workflow using the default single pending slot cannot replace other waiting updates. GitHub supports up to 100 queued runs; queue order follows when each run starts waiting, not a guaranteed workflow dependency order.
- `tests/test_workflow_concurrency.py` guards the complete participant set and requires the shared queue policy at workflow scope. Other concurrency groups and their cancellation policies are unchanged.
- Reference: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#example-queueing-multiple-pending-runs

## Award addition — 23 October 2026

- Added the user-certificate-verified SDSE 2026 Honorable Mention poster award to `data/awards.json`; the collection now contains 11 awards. About cards, homepage totals and annual award counts use this collection; homepage fallback totals are also updated.
- The displayed 14–16 October 2026 range is the conference period printed on the certificate, not a separately verified award date; `sortDate` uses the period end for ordering. Unverified Chinese metadata and external URL remain empty.
- This award is text-only. No certificate or announcement slide is published; the event photograph belongs to News, and no award-record button appears without a verified URL.

## Curated News — 23 October 2026

- `data/news.json` is the manually curated source for academic updates. Stable IDs become `news/<id>.html` story URLs; historical `news.html#<id>` links redirect to the story; `sortDate` determines newest-first order, while `dateLabel` explicitly distinguishes conference periods from award dates.
- `scripts/build_news.py`, called by `scripts/build_seo.py`, generates the marked Latest News block (up to three entries) in `index.html` and bounded `news.html` / `news/*.html` lists and stories. It also derives homepage award fallback counts from `data/awards.json`. News uses the existing About head, header and footer for consistent SEO, GA4 and mobile navigation. The SEO generator includes every generated news page in the sitemap and the News entry in llms listings.
- Homepage Latest News appears after metrics and before the About preview. The archive is reached through View all news; primary navigation stays unchanged.
- Optional image metadata stores thumbnail/display/full paths, dimensions, alt text and caption. `assets/images/news/sdse-2026-poster.webp` is the lazy-loaded, uncropped display image; `sdse-2026-poster-full.jpg` opens at full size. Neither includes embedded EXIF metadata. No certificate or announcement image is published.
- News is separate from scholarly outputs and awards and never feeds research analytics or output counts. Awards remain text-only records.
- `build-seo.yml` watches news source, award source and news generator changes; its existing generated-HTML commit step includes the archive and homepage.

## News pagination and thumbnails — 23 October 2026

- Homepage shows the latest three summaries with optional 140 px desktop / 88 px mobile uncropped thumbnails. `assets/images/news/sdse-2026-poster-thumb.webp` is a dedicated small WebP; list views never reference full-size image resources. Items without an image use text-only layout.
- Homepage and generated News pages use a versioned stylesheet URL maintained by the news generator so cached CSS cannot leave new thumbnail markup in the old stacked layout after deployment.
- `news.html` is the latest-summary index, at most 10 items. Additional pages are `news/page-2.html`, etc. Annual archives use `news/2026.html` and, when needed, `news/2026-page-2.html`. Year navigation and Previous/Next are ordinary static links; browsers never fetch the complete news JSON.
- Each full article is `news/<id>.html` with distinct title, description and canonical metadata. Only story pages load the display photograph; the full-size file loads on click. Root `news.html#<id>` historical links redirect by URL-safe ID, including older entries beyond page one.
- The news generator returns its generated URL list to `build_seo.py` for sitemap inclusion. It only removes obsolete direct `news/*.html` files bearing its generated-file marker; manually maintained files are preserved. Reserved `page-<number>` story IDs are rejected to prevent pagination collisions.
- `relatedUrl` optionally links a story to its award record; ordinary news has no mandatory award link. The SDSE story uses the approved congratulatory copy and preserves the ordered collaborators.
- Editorial revisions belong in `data/news.json` (`title`, `summary`, `paragraphs`) and reach previews, archives, stories and story metadata through the existing SEO/news generator. Humanizer is a local editing aid, not a GitHub Actions dependency; curated IDs, dates, source links and media metadata remain authoritative.
- Optional `relatedPublications` stores explicitly verified IDs from `data/publications.json`. `build_news.py` resolves canonical titles and individual page slugs through `validate_publications.publication_slug`, validates references before writing, and renders links within exact title mentions on full stories. Unmentioned titles receive a separate Related publication link; bounded summaries remain unchanged. WCPEC-9 links both conference records, SDSE links its matching poster abstract, and TwIChE links the Chinese award-winning article. The existing SEO workflow already watches both JSON sources and the news builder; no automatic title matching or scholarly-record mutation occurs.
- `tests/test_news.py` covers 24 synthetic entries across two years, bounded pages, navigation paths, thumbnails, text-only fallback, repeatable builds, stale generated-file cleanup, manual-file preservation and reserved IDs.

## TwIChE 2025 news — 23 October 2026

- Added the user-provided 29–30 November 2025 conference and Chemical Engineering Masterpiece Award story to `data/news.json`; it generates `news/twiche-2025-masterpiece-award.html` and the new `news/2025.html` archive. The existing award record is reused, preserving 11 awards.
- Optional `additionalImages` contains further photo metadata using the same display/full path, dimensions, alt text and caption fields as the primary image. Only story pages render these lazy-loaded figures; homepage/list thumbnails still use the primary image only.
- Five `assets/images/news/twiche-2025-*` assets provide two metadata-free display/full photo pairs and one group thumbnail. User-supplied Chinese given names without verified English forms remain in Chinese.
- Shared `app.js` navigation recognizes nested `/news/` pages alongside publication/patent pages, preserving root-relative destinations after JavaScript rebuilds the menu. Generated news pages version their app script reference to refresh cached navigation code.

## Laboratory naming audit — 23 October 2026

- Use the user-confirmed official name `Frontier Materials Research Group (FMRG)` in About, news summaries, story text and generated metadata. `data/news.json` remains authoritative for news copies; `about.html` owns the group service-card heading.
- Repository-wide text audit distinguishes the lab name from its valid `frontiergroup.tw` domain and unrelated scientific terms or journal titles containing Frontier/Frontiers.

## CSET news sources — 23 October 2026

- News entries optionally store `sources` (HTTPS `url` and `label`); `build_news.py` renders clickable citations on full stories only. The 2023 Innotech story adds a 2023 annual archive through the existing SEO build.

## WCPEC-9 news and conference posters — 1 December 2026

- `data/news.json` adds `wcpec-9-2026-poster-presentations`, covering both WCPEC-9 posters co-authored by Wei-Hao Chiu: `3-1-AP-02` on 16 November and `3-2-BP-02` on 17 November. The official technical program verifies the titles and dates on printed pages 179 and 208, with both codes listed under his name in the author index on page 445. The user-provided photograph also verifies `PP0017` for the latter poster.
- The existing SEO/news generator produces `news/wcpec-9-2026-poster-presentations.html`, includes it in the homepage's latest three summaries and the 2026/latest archives, and adds its URL to the sitemap. Three metadata-free `assets/images/news/wcpec-9-2026-poster*` assets provide an uncropped thumbnail, display WebP and full-resolution JPEG. The private supplied agenda is not published; the story links to the public official program. Publication records, author order and scholarly/award counts retain their existing sources.
- The two existing, protected WCPEC-9 records in `data/publications.json` additionally store optional `conference.presentationDate` (ISO date) and `presentationCode`, distinct from the conference period and `abstractNumber`. Shared `conferenceInfo()` and `conference_info_html()` display these fields in browser cards, the static Publications list and the two generated detail pages. Only verified details are populated: both are posters in the official program; the supplied photograph confirms Wei-Hao Chiu's own presentation and abstract `PP0017`. Original manuscript authorship/content, bibliographic dates and all analytics flags are preserved; the latest collection contains 95 outputs, including 49 conferences after the independent SSDM 2010 addition.
- WCPEC-9 conference buttons now link to the appropriate physical page of the archived official program (`urlType: official-program`), as recorded in `CONFERENCE_LINK_AUDIT.md`. The Publications list and both WCPEC-9 detail pages version their app script as `conference-presentations-20261201` so browser rendering retains the new fields with cached assets. Other detail-page script URLs and workflows are unchanged.

## Experience and Education logos — 23 October 2026

- About institution artwork is stored unchanged under `assets/images/institutions/`. Static `about.html` maps each logo to its career or education record; CSS clips surrounding whitespace while retaining the complete mark and original aspect ratio. Education keeps its department destination links.

- The user-supplied FMRG logo appears on the existing Frontier Materials Research Group service card in Experience.

- Both Energies Guest Editor cards display the user-supplied Energies and MDPI logos; the wide Energies source uses the same whitespace-only CSS crop.

- About logo pairing audit: all three Chang Gung University career entries show its university logo, with the supplied CSET/CRST center logo where available. Each degree shows both its university and original department logo within the existing department link. NSP/URECO and both Energies/MDPI pairs remain present; FMRG and ITRI retain their own marks. No unprovided center or award logo is inferred.

## Funding and award logos — 23 October 2026

- `app.js` maps the existing agency/organization names to local logos without changing academic JSON: NSTC for two NSTC projects, TwIChE for the two chemical-engineering society awards, and the user-supplied year-neutral TIE logo for the 2023/2025 Innotech awards. Unmatched records retain their text layout. Logo images preserve proportions and accessible names on desktop/mobile; About and Projects version their CSS/JS URLs.
- NSTC artwork is the complete original header SVG from https://www.nstc.gov.tw/folksonomy/detail/95e64744-1e2e-42ed-8a16-1b95c91f21d5?l=ch (only `viewBox` attribute casing normalized); TwIChE artwork is https://www.twiche.org.tw/sites/default/files/logo-h.png, linked by https://www.twiche.org.tw/zh-hant. TIE artwork was supplied by the user. All assets reside in `assets/images/institutions/`.

## Chinese publication additions — 23 October 2026

- Add Materialsnet articles 51511 and 51512 as separately dated Chinese professional-review installments (2022-10-31 and 2022-11-02), and the Lawdata 537187 Vacuum Technology review (2021-06, 34(2), source-reported page 27). Preserve Chinese author names where verified English forms are unavailable; missing DOI/citation data stay empty. No full article text is republished.
- The supplied Airiti 2021 module-review URL already belongs to `10.29803/ce.202108_68(4).0006` and is not duplicated. Total outputs/research outputs become 46/44; core journal and journal-metric counts remain 38, and the two theses remain excluded. New Chinese records have all four bibliometric analytics flags false. Existing records and manual decisions are preserved.

## User-provided conference records — 23 October 2026

- Add 13 distinct user-supplied conference manuscripts from SDSE 2023/2025/2026, PESI 2026, TwIChE 2023/2025, IEDMS 2023, and the 18th FPG Applied Technology Seminar (2023). Keep the existing 2008 conference record; conference/overall/research counts become 14/59/57, with 38 core journal records and two excluded theses unchanged. Preserve manuscript author order, abstract, keywords and affiliation links; full-paper versus abstract labels describe supplied document types, without claiming proceedings publication or peer review. No journal DOI, citation count, JIF or FWCI is copied.
- Optional `conference` stores name/acronym, conference date range, location, official URL, presentation/acceptance status, abstract number and presenting author when explicitly evidenced. `sourceDocument` stores only a basename; source Office files, private local paths, login screenshots, template biographies and reviewer comments are not published. All new records are automation-protected. `build_seo.py` and shared `app.js` render matching conference information, preserving source/generator ownership. `sdse.png` is the user-supplied year-neutral conference logo, shared with matching award cards; TwIChE reuses the existing official mark.
- SDSE 2026 LMA is explicitly Accepted, Poster, abstract 00145, with Wei-Hao Chiu as presenting author, supported by the user screenshot and document legend. Other acceptance/presentation claims remain blank unless explicitly evidenced. Preserve Yan-Duo Lin as written in the 2023 SDSE HTM abstract and flag correspondence uncertainty. The Chinese laser-crystallization paper is authored by 陳思羽, Wei-Hao Chiu, Kun-Mu Lee; its asterisk has no explicit correspondence legend. Filename dates are not presentation dates. Preserve the independent existing FPG award record.
- Conference date sources: https://www.mcut.edu.tw/p/404-1000-75620.php?Lang=zh-tw ; https://2026.sdsemcut.com/site/mypage.aspx?lang=en&pid=25&sid=1708 ; https://sdse.mcut.edu.tw/p/406-1063-62228%2Cr1466.php?Lang=zh-tw ; https://polymers-int.org/ ; https://2023twiche.conf.tw/site/mypage.aspx?lang=cht&pid=901&sid=1494 ; https://iedms2023.nsysu.edu.tw/ ; https://iucc.mcut.edu.tw/p/406-1016-60038%2Cr11.php?Lang=zh-tw . TwIChE 2025 retains the previously verified 29–30 November conference dates.

- Conference manuscript affiliations render their complete source `raw` address once in static and browser views; parsed department/institution fields remain available for structured data and analytics.

### Selected conference data expansion and bilingual FPG rendering — 23 October 2026

`data/publications.json` now contains 72 outputs (70 non-thesis outputs, 38 core international journals, 27 conference records, 5 Chinese journal records and 2 theses). Thirteen additional event-specific conference records use the existing protected manuscript schema and taxonomy mappings. `conference.nameEn`/`nameZh` are optional bilingual venue names: the combined name remains in `journal` and `conference.name` for citations, structured metadata and existing consumers; `conference_info_html` and `conferenceInfo` additionally render the two names as separately labelled, language-tagged paragraphs on static and browser-rendered cards/detail pages. The 18th, 19th and 20th FPG Applied Technology Seminar editions use this display. No new data files or workflow are introduced. Rebuild through `scripts/build_seo.py`; validate with `scripts/validate_publications.py` and the conference/thesis regression tests.

## CGU Pure conference additions — 23 October 2026

- Added two source-verified proceedings records: ISOS 15 (2024, Berlin, 30 September–2 October) and EU PVSEC 2025 (Bilbao, 22–26 September). Preserve the distinct ordered author lists and institutional source URLs. Publication year is known; event dates remain conference metadata. DOI, abstract, presentation type, correspondence and per-author affiliation links remain unknown. Both records are automation-protected and excluded from bibliometric metrics; international collaboration remains unknown.
- Conference/overall/research-output totals are now 29/74/72; 38 core journals and two excluded theses remain unchanged. The existing generator creates `publications/isos-15-2024-pvdf-hfp-space-reliability.html` and `publications/eu-pvsec-2025-pvdf-hfp-space-reliability.html`, listing and discovery entries from the authoritative JSON and taxonomy.
- Static and browser conference labels distinguish proceedings papers, full manuscripts, extended abstracts and abstracts using the existing document type.


## Publication attention widgets — 23 October 2026

The shared app.js loads assets/js/publication-attention.js, which discovers DOI links in publication cards (including generator-owned detail pages), adds official PlumX custom elements and Altmetric donut badges, and observes filtered/replaced cards. assets/css/publication-attention.css positions widgets at the right on desktop and below content on mobile. Providers supply live metrics directly; no JSON, generator, Actions or analytics values are changed.

On independent publication pages, the enhancer groups the existing bibliographic header in .publication-detail-overview with a right-hand widget rail; abstract, highlights, graphical abstract and citation sections retain the full article width. The generated HTML remains authoritative and is not edited by hand.

The authorship enhancer removes any existing affiliation block within the card, including the nested detail overview, before rendering its replacement. This prevents duplicate affiliations when attention and authorship initialization complete in either order.

The widget module listens for mobile breakpoint changes to update PlumX popup direction (top on mobile, left on desktop). Altmetric uses top popovers; mobile centers the rail to keep popovers inside the viewport.

- WCPEC-9 conference records use the user-supplied original `assets/images/institutions/wcpec-9.png` logo in both `app.js` publication cards and `build_seo.py` detail pages, with proportional responsive sizing and descriptive alt text.
- PVSEC-35 records likewise use the user-supplied original `assets/images/institutions/pvsec-35.png` logo in publication cards and generated detail pages.

- ISOS 15 uses the user-approved white-background `assets/images/institutions/isos-15.png` logo in shared publication cards and generated detail pages, preserving proportions, responsive sizing and accessible alt text.

## Conference link audit — 23 October 2026

- Conference URLs must identify the correct edition on an official conference or organizer site; publication repositories and journal special-issue calls are not conference websites. `conference.urlType` distinguishes `conference-site`, `organizer-page`, `official-program`, and `unavailable`; optional `websiteNote` explains an unavailable official website. Shared browser cards and SEO-generated pages use matching labels; no URL means no external conference button. Preserve publication/source URLs and all scholarly metadata.
- See `CONFERENCE_LINK_AUDIT.md` for the audit of all 29 conference records (18 event groups), verified destinations and unavailable sites. Do not restore failed/repurposed historical domains without rechecking their live content and edition.


## PDF bibliography reconciliation and PlumX initialization — 23 October 2026

- See `PDF_BIBLIOGRAPHY_AUDIT.md` for all five source comparisons, duplicate decisions, verified external identifiers and held conflicts. Added 1 journal, 19 conference contributions, 2 awards and 2 patent publication documents; totals are 94 scholarly records (92 research outputs, 39 core journals, 48 conferences, 5 Chinese journals and 2 theses), 13 awards, 16 patent documents in 9 existing families. Existing manual records and public URLs are preserved.
- Bibliography-only conference records use document type `other`, unknown peer review and empty unavailable content/metrics. Keep them automation-protected; do not infer a complete abstract/manuscript, author roles or international collaboration. Source documents store basenames only. Doubtful ESOC, duplicated-author SDSE/ISOS, PESI title variant and possible bilingual duplicate remain held as recorded in the audit.
- Patent source, metadata and families feed `build_patent_pages.py`; run `build_seo.py` followed by `build_patent_pages.py`, matching the workflow order, so family pages, redirects, sitemap and llms entries agree. Publication author names are synchronized as pending profiles with empty unverified fields. SEO generation derives homepage core/research-output/patent fallback counts from the authoritative JSON.
- `app.js` exposes a collection-readiness promise before DOMContentLoaded and resolves it after initialization or fallback. `publication-attention.js` waits for it before starting official widget requests; transient PlumX errors receive one remount after its five-second provider error-cache period, only while the target remains connected. Empty/not-found results remain hidden, a subsequent load restores visibility, and filtered cards continue to be observed. List/detail script versions are generated together.

## Per-article original authorship verification — 23 October 2026

- AUTHORSHIP_PUBLISHER_AUDIT.md records all 94 per-record review outcomes and public original evidence. data/publications.json stores publisherVerification provenance, per-publication sourceName conflicts and locked manual authorship/affiliation arrays; global author current positions remain independently owned.
- update_publication_authorships.py scopes JATS extraction to article authors, resolves correspondence versus equal-contribution footnotes, excludes editors and affiliation labels/emails, and matches shared correspondence emails by initials. When both authorships and affiliations are explicitly locked on a manual record, automatic merge returns that reviewed record unchanged.
- app.js and build_seo.py prefer raw original text for publisher-verified affiliation records. The existing SEO and patent generator sequence regenerates cards, detail pages and structured data. sync_publication_authors.py adds restored names only as pending profiles. No workflow, analytics-input or citation-count data flow changes.

## SSDM 2010 conference addition — 1 December 2026

- `data/publications.json` contains the protected DOI record `10.7567/ssdm.2010.p-14-13`; `data/publication_taxonomy.json` maps it to DSSC / Photoanodes. Crossref and the doctoral-thesis bibliography verify the bibliographic identity and full author order; the SSDM program (p. 31) verifies poster P-14-13 and the affiliation links to National Chiao Tung University, ITRI and National Cheng Kung University. Use the program main-conference dates, 22–24 September 2010, separately from the publication date, 23 September.
- `scripts/build_seo.py` generates `publications/10-7567-ssdm-2010-p-14-13.html`, the listing, discovery files and derived counts. Counts become 95 total / 93 research outputs / 49 conference records / 39 core journals / 2 excluded theses. The record uses the existing conference-extended-abstract schema, four false bibliometric flags and manual automation protection; no updater or workflow schema changes are required.

## Collection-wide publication content verification — 1 December 2026

- `data/publications.json` remains the content source for all 95 records. Verified additions fill previously empty abstracts/summaries, publisher Highlights, keywords and original graphics in `GA/`; prior author content, bibliography, manual locks, analytics and record identities remain intact. Field-specific sources and checked dates are appended to the existing `contentStatus` provenance. Unretrieved content stays empty; article figures and covers are not relabelled as graphical abstracts.
- `scripts/build_seo.py` supports optional `abstractLabel` for explicitly identified publisher summaries/excerpts and official program synopses, defaulting to `Abstract`. Optional `graphicalAbstractSource` adds an HTTP(S) source-credit link under a locally stored image; existing graphics without a source field retain their original rendering. Both paths escape visible/attribute content. `tests/test_publication_content.py` covers source-type labelling, default compatibility, escaping, credit links and generated-page/image consistency.
- The existing SEO workflow, JSON-LD, sitemap and type-aware Insights completeness calculation continue to consume the same source fields. Confirmed missing publisher sections use the existing `not-available` state; failed source retrieval stays pending. No publication counts, bibliometric flags or automation schedules change.

## FMRG news additions (3 December 2026)

- `data/news.json` adds three approved stories: `nstc-2025-energy-research-meeting`, `chemcomm-2023-inside-front-cover` and `sdse-2024-fmrg-participation`. The existing news/SEO generators produce their story pages, the new `news/2024.html` archive, year navigation, the latest-three homepage selection and sitemap entries. The source has seven stories, including the four existing updates.
- Five FMRG event photographs and cover images use the existing `image` / `additionalImages` fields and thirteen local assets. Main images have a WebP thumbnail, a display WebP and a full-resolution JPEG; additional photographs have display/full pairs. Images retain their complete composition, omit embedded metadata and credit FMRG in captions and linked sources. The ChemComm cover belongs to News. Publication and award source data and counts are unchanged.
- The ChemComm story stores the publisher-verified first-publication date, 14 November 2023, in `sortDate` and `dateLabel`. Its `sources` include the RSC article page and the existing FMRG links. The news generator carries the publication date to the latest list, 2023 archive and full story. The body, caption and source labels omit the FMRG announcement date.

## CSET thermal-management seminar news — 3 December 2026

- `data/news.json` adds `cset-2026-ai-thermal-management` for the 25 November 2026 seminar, bringing curated news to ten stories. The existing SEO/news generators update the latest-three homepage preview, News index, 2026 archive, individual story and sitemap. The existing `image` / `additionalImages` fields hold the poster-side group photo, lecture photo and post-seminar photo at 驛站, with seven metadata-free thumbnail/display/full-resolution assets under `assets/images/news/cset-2026-thermal-management-*`.
- The official CSET announcement verifies the event, speaker and host; university profiles verify names and roles. The owner’s saved Gmail seminar summary supplies the technical overview, while the owner supplies the photographs, first-photo identities and reflection on the wall inscription. Only the curated summary and public source links enter the site; the private email and transcript stay outside repository content. The schema, generators, workflows and scholarly/award data flow remain unchanged.
- The Humanizer revision covers the story title, preview summary, all five body paragraphs and all three captions. It reads as the owner’s activity record and retains the cooling topics and participant roles. The owner confirms the group’s agreement with the wall inscription through the exact sentence `We particularly liked the words on the wall: “Good Science Begins with Communication.”` The story uses its three original photo records, public sources and stable URL.

## About professional membership — 10 December 2026

The Professional Membership card is maintained directly in `about.html`, in the Experience side stack after FMRG and before the first Guest Editor card. It reuses `card service-card` and the existing responsive layout. The SEO generator updates navigation, Person metadata and footer links while preserving this card. Membership does not feed career titles, affiliations, awards or analytics.

The card displays the society name and membership in English first, with Chinese translations in parentheses. Its `Visit TPS website ↗` action opens the [official English website](https://www.photonics.org.tw/en/) in a new tab.

The card uses the original PNG logo from the [society website](https://www.photonics.org.tw/tw/themes/CADCH_00028A/images/logo.png), saved unchanged as `assets/images/institutions/tps.png`. Existing `group-logo` and `institution-mark` styles display the complete artwork at its original aspect ratio.

## Awards renderer repair (10 December 2026)

`recordOrganizationLogo` is shared by award rendering and lives outside the generated `GRB_PROJECT_FUNDING_START` / `GRB_PROJECT_FUNDING_END` block in `assets/js/app.js`. The GRB funding and content updaters replace that block without removing the helper. Awards use the existing TwIChE, SDSE and Taiwan Innotech Expo artwork; unmatched organizations keep their text layout.

`tests/publication_sort.test.js` checks Awards initialization from the saved JSON, search/reset and logo rendering. Its Python wrapper also runs the Awards checks after each GRB UI updater rewrites a temporary copy of the app.

## 作者識別與連結修正（2026-12-10）

Publication Insights 載入 `publication-author-identity.js`，先依相符的 `authorships.authorId` 查作者目錄，再以 `name`、`displayName`、`nameZh` 與 `aliases` 對應。Pending 表、合作網路節點及共同篇數均以作者 id 計算；同一篇的中英文別名只計一次。姓名正規化沿用 `app.js` 的 Unicode 字母、數字與組合音標規則。姓名對應多個 id 時保留待核對狀態，避免任意合併同名者。圖表、作者卡與 CSV 顯示目錄姓名，搜尋也接受中文及別名。學位論文仍排除於研究分析。

四個指定 MDPI PDF 的 `version` 參數在 `data/unpaywall.json` 與 `update_unpaywall.py` 的 URL 處理處同步移除，避免 API 更新後恢復。四張使用中的服務 logo 改用無空白檔名，首頁引用同步更新。SDSE 2025 連結以明志科技大學公告為目的地。靜態頁面由 `build_seo.py` 及 `build_patent_pages.py` 依序產生。`tests/publication_author_identity.test.js` 與 `tests/test_website_audit.py` 驗證中文識別、別名合併、逐篇去重、PDF URL，以及兩筆人工國內合作判定的自動更新保護。

## 計畫資料更新（2026-12-11）

`data/projects.json` 保存三項國科會與兩項校內計畫。低軌衛星鈣鈦礦計畫的共同主持人角色、2022-08-01 至 2026-07-31 期間及 NT$8,978,000 總經費依使用者提供的計畫紀錄；英文題名與 GRB 連結由長庚學術能量集萃核對。GRB 的年度資料只補空白欄位，保留已確認的完整期間、角色與經費。

可選的 `fundingScope: "total"` 讓卡片顯示 Total funding／總經費；既有 GRB 計畫仍顯示本期經費。兩個 GRB UI 模板與 `app.js` 使用相同標籤規則。排序以已記錄的金額比較，選單標為 Highest reported funding。`collection_pages.py` 為 Projects 的 app script 設定版本，`build_seo.py` 從計畫 JSON 同步首頁的靜態計畫數。既有日期狀態、搜尋、年度與角色篩選繼續使用同一份資料。

`update_grb_projects.py` 的編號驗證接受可選的 `-MY` 正整數後綴，讓 `-MY4` 多年度計畫通過原有欄位檢查。`tests/test_grb_projects.py` 驗證單年度與多年度編號、錯誤後綴拒絕，以及年度同步對已確認完整期間、總經費與角色的保留。

Projects 的頁面骨架由 `projects.html` 維護，年度圖表上方不顯示獨立的結果筆數。共用 `initCollection` 只在頁面有 `resultCount` 元素時更新筆數，讓計畫篩選與圖表在移除該元素後仍正常運作。

## JSAP 2025 秋季會議摘要（2026-12-12）

`data/publications.json` 保存海報 `8p-P01-38` 的書目與作者單位。`data/conference_series.json` 對應 JSAP 秋季會議系列，`data/publication_taxonomy.json` 沿用 Redox Flow Batteries 的 `VRFB: Electrodes` 分類。本機清冊共 96 筆，其中 50 筆為會議出版品、39 筆列入核心期刊統計，另有 2 筆學位論文。

`scripts/build_seo.py` 產生 `publications/conferences/index.html` 與 `publications/jsap-2025-autumn-8p-p01-38.html`。這筆摘要的刊名欄留白，書目與分享文字使用 `conference.name`，SEO 使用 `citation_conference_title`。分類列表與詳細頁均可顯示日文會名 `nameJa` 和發表語言 `presentationLanguage`。

詳細頁依 `authorshipMetadata.sourceUrls` 的 `abstractPdf`、`presentingAuthor` 與 `publicationDate` 分別連到原摘要、正式議程與摘要集發行公告。摘要 PDF 由原出版平台提供。列表套用篩選後，`app.js` 依出版品的穩定 ID 對應作者單位與角色上標，既有 DOI 也可用於對應。

## 科學上下標（2026-12-12）

`data/scientific_notation.json` 保存已核對的精確表達式、來源及 DOI 專用規則。`publications.json` 的可選 `scientificNotation.expressions` 保存同篇原文才能判別的擷取差異，例如 CEJ 的 `Rct`、兩種不同的 vanadium 離子及 `MAPbI(3)`。書目、摘要、識別碼與引用字串維持原有純文字；這些規則只控制讀者看到的排版。

`scripts/scientific_notation.py` 與 `assets/js/scientific-notation.js` 共用規則，`assets/css/scientific-notation.css` 只設定科學標記的字級與基線。節點只接受文字及含單一字串值的 `sub`／`sup`；所有文字逐段跳脫，不接受原始 HTML。既有 Unicode 上下標轉為語意節點，alt 與 SVG 等純文字表面則用 Unicode。DOI、PMID／PMCID、URL、電子郵件與檔名不參與轉換。作者地址索引沿用原來的 renderer 與 CSS。

`build_seo.py` 在重建時同步瀏覽器規則，產生論文、學位論文、分類卡片與 citing-article 標題。News、專利及前端 Research、計畫、獎項與 Insights 使用相同格式化函式。`site_navigation.py` 在 app 與 inline charts 執行前載入共用模組及專用樣式，並統一更新相關資源版本。獨立的 Website Insights 也明確載入這兩個資源，Top pages 的科學題名採用相同渲染；GA4 來源 JSON、路徑與數字保持原值。兩個 GRB UI 模板保留同一條渲染路徑，避免自動更新把排版移除。SEO workflow 監看規則、模組與 renderer，保存生成的瀏覽器規則，並執行上下標回歸測試。

新增成果含已核對表達式時，正常匯入與重建即可排版；不認識或有歧義的表達式須先查同篇正式來源，再新增精確規則。自動 metrics 或作者更新不改寫 `scientificNotation`。`tests/test_scientific_notation.py` 驗證來源文字保留、安全節點、靜態與 JS 一致、編號及路徑保護、已正確的 Unicode，以及無 DOI 新紀錄連續重建。`scripts/audit_scientific_notation.py` 從 sitemap、生成紀錄與本機 HTML 建立逐頁清冊，輸出待核對候選；本機瀏覽器的逐頁結果、截圖與報告保存在 `tmp/scientific-notation-20261212/`。
