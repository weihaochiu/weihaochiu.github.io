# Wei-Hao Chiu Academic Website — Requirements and Maintenance Record

## V20 approved information architecture

- Primary navigation: About, News, Research, Publications, Patents, Projects.
- The site name links to the homepage; Home is not repeated in the navigation.
- About consolidates Experience, Education and Awards.
- Publications, Patents and Projects retain dedicated searchable pages.
- Homepage uses a long-scrolling profile layout with concise section summaries.
- The annual chart defaults to Publications and can switch to All outputs.
- Research-theme filters are alphabetized; years remain newest first.
- Formal affiliation is displayed with the role, not as a photograph caption.
- Google Scholar metrics are obtained only from profile ID `ZYbNQb8AAAAJ` and retain the last valid values if retrieval fails.
- Social preview metadata uses a dedicated 1200 × 630 image.

## Research page update — 15 July 2026

- The Research page uses three established themes in this order: Perovskite Solar Cells, Redox Flow Batteries, and Dye-Sensitized Solar Cells.
- Do not create an `Advanced Materials and Optoelectronic Research` theme until a coherent body of work has developed sufficiently to justify it.
- The Research page does not use a publication bar chart or separate Research Topics labels.
- Each theme contains an approximately 200–250-word English research narrative synthesized from the abstracts and findings of the existing publications assigned to that theme.
- Each theme automatically calculates its research period from the earliest and latest assigned publications.
- Each theme automatically displays its peer-reviewed publication count.
- Each theme automatically lists the three newest publications and the three most cited publications.
- Featured publication entries display DOI, current Google Scholar citations, and Mendeley readers with outbound links when verified URLs are available.
- Publication selections and metrics must be derived from the existing verified files: `data/publications.json`, `data/publication_taxonomy.json`, and `data/mendeley_metrics.json`.
- The Publications page is not modified by this Research page update.

## Data preservation

Verified collection files in `data/` remain authoritative. Do not replace them with inferred or generated content.

## Google Scholar profile snapshots

- Use the existing successful SerpAPI author request for `ZYbNQb8AAAAJ` to update both annual history and homepage profile metrics. Keep its request count and API key unchanged. Map `totalCitations` to `citations`, and copy `hIndex`, `i10Index`, source, profile information and `lastSuccessfulUpdate` from the same validated snapshot.
- Validate the returned author ID, saved profile ID and URL, Scholar source, all three nonnegative integer metrics, annual history and timezone-aware success timestamp before writing. Reject older snapshots and conflicting values with an equal timestamp. On request or validation failure, retain all previous successful metrics and their date, and report that the profile was not updated in Actions warnings and the job summary.
- The offline repair test uses the 7 December 2026 snapshot with 1,246 citations, h-index 16, i10-index 25 and `2026-12-07T14:35:16.676157Z`. The footer displays `7 December 2026` in Asia/Taipei for that fixture. A repair preserves the original success time and must never replace a newer snapshot.
- Keep direct HTML scraping limited to per-publication Scholar citations and links. It must not replace homepage profile metrics. Keep OpenAlex metrics separate. Both scheduled and diagnostic history workflows must retain the synchronized Scholar JSON files.
- Render the homepage's three Scholar values and footer date as one validated group. Incomplete, invalid, older or conflicting data must leave the displayed group intact. Test snapshot acceptance, rejection and rendering locally without external API requests.

## 首頁與共用頁尾的靜態數字（2026-12-15）

- 首頁的成果總數、專利家族數、兩處獎項數及四個來源的研究指標，都由站內 JSON 產生。About 的獎項數、Publications 的分類數和 Patents 的文件、家族、核准及公開申請件數也要能在 JavaScript 載入前讀取。篩選和即時更新沿用現有 JavaScript。
- 核心期刊年度表與圖表使用相同的 `analytics.coreJournalCount` 條件。年份涵蓋首篇到末篇，中間沒有論文的年份顯示 0。圖表無法載入時，訪客可直接讀表。圖表載入後，表格仍供螢幕閱讀器使用。
- Google Scholar 和 OpenAlex 各用自己的作者資料。Crossref 的引用總數、h-index 和 i10-index 只計入已驗證的逐篇引用數。Mendeley 顯示各篇讀者數的合計，同一人閱讀多篇會重複計入。
- 頁尾版本與網站日期取自 `site_meta.json`。Scholar 日期取自 `scholar_metrics.json` 的 `lastSuccessfulUpdate`，以台北時間顯示。略過更新時保留前次成功的數字和日期。資料讀取失敗時保留已產生的值。
- 業界年資只計 Neo Solar Power 和 United Renewable Energy 的任職期間。首頁顯示完整年數加上「+」和起訖年月，About 使用同一筆期間。2012 年 11 月到 2021 年 2 月顯示為「8+」與「Nov 2012 – Feb 2021」，不計入大學研究工作。
- 人工推送相關資料時，SEO 工作流程應重新建置。排程更新資料時也要同步產生 HTML，或明確啟動 SEO 工作流程。測試須直接核對已存的 HTML 與來源資料，數字或日期不符時失敗。

## Publication metric sorting — 1 December 2026

- Publications in the main navigation opens four category pages: International Journal Publications, Chinese Journal Publications, Conference Publications and Theses & Dissertations. Show a separate Other or Unclassified category when it has records. Each category ranks only its own records.
- Both journal pages offer a journal-name dropdown in alphabetical order (English or Chinese pinyin), research themes, search and year selection. International journals offer separate descending sorts for Google Scholar citations, OpenAlex citations, Crossref citations, OpenAlex FWCI and Mendeley readers. Other searchable categories offer the sources with available values. Each metric option and result note identifies its source.
- Metric sorts and both title directions rank across the selected years. Only date-based views add year subgroups. Theses & Dissertations lists the two degree records directly.
- The conference dropdown shows each reviewed series once as its full name, acronym in parentheses, and total number of records across editions. Search accepts the original edition, full name, acronym and location. Use the actual event start date for the year. Keep undated records in the unfiltered list. Presentation format and document type are independent filters. Preserve separate series such as PVSEC and EU PVSEC.
- The Publications Year dropdown offers checkboxes for all recorded years, newest first. Checking any number of years immediately shows records from any of those years together with the other active filters. Clearing the last year, choosing Show all years, or resetting the filters restores the full year range. Selecting a chart segment sets its single year and theme.
- The selected metric is the primary descending sort key. Only equal values use publication year descending, then publication date and title for deterministic ordering.
- Use the existing source-specific JSON without substituting another provider's count. External metrics require a verified record; citation/FWCI analytics flags and research-analytics exclusions remain authoritative. Missing or invalid values sort after valid values, including genuine zero values; do not invent missing metrics.
- Filtered lists have shareable URLs. A publication detail retains the category, search, selected years, other filters and sort. Both browser Back and Return to publications restore the originating list position. A direct visit to a detail returns to its category and record. Old category and record bookmarks on `publications.html` continue to work.
- Each category has a canonical URL, crawlable static cards, citation metadata, structured data and an entry in the sitemap. Stable individual detail URLs continue to identify each record.

## Patent and project collections

- Patents supports family and document views, year checkboxes, jurisdiction, Invention patent / Utility model, document stage, assignee and text search. Apply all filters to the same document before counting or grouping families. An application without a confirmed patent type appears under All patent types. Families use the earliest matching document date. Both views offer newest, oldest and both title directions.
- Projects supports search, active-year checkboxes, funding agency, status and role. A project matches any selected year in its period and appears once. Always offer Ongoing, Completed, Principal Investigator (計畫主持人) and Co-Principal Investigator (共同主持人), including zero-result roles. Offer Upcoming when a future project exists.
- Projects omits the standalone result count above the annual chart.
- Use the current calendar date in Asia/Taipei for project status. The start and end dates are inclusive. Recalculate after local midnight or on returning to the page. Use the recorded status when the dates cannot determine the result. The card and status filter use the same value.
- Projects offers start date in either direction, Title A–Z / Z–A across years and highest reported funding in NT dollars. Cards distinguish confirmed total funding from GRB current-period funding. Genuine zero funding ranks above an unknown amount. Patent and project URLs preserve filters, view and sort.

## Publication Open Access and sharing — 15 July 2026

- The website is hosted on GitHub Pages, not Google Sites.
- Each publication DOI is checked through the official Unpaywall API by GitHub Actions.
- A publication displays `Open Access PDF` only when Unpaywall supplies a direct legal PDF URL.
- When Unpaywall supplies only a legal OA landing page, display `Open Access Version` instead.
- A non-OA publication must not display an OA button or an empty placeholder.
- OA links open in a new tab and must not attempt a forced cross-origin download.
- Each publication has a compact `Share` action rather than a permanently expanded social-media list.
- Use the native Web Share interface when supported; otherwise provide Copy link, Email, LinkedIn, X (Twitter), and Facebook.
- The publication Share action uses the canonical single-publication URL. Legacy shared list anchors resolve to the matching category, scroll to the record and highlight it.
- Unpaywall data are stored separately in `data/unpaywall.json`; verified publication records in `data/publications.json` remain unchanged.

<!-- PUBLICATION_AUTHORSHIP_REQUIREMENTS_START -->
## Publication authorship and affiliation metadata

- `data/authors.json` stores author profiles. Keep `affiliation` and `affiliationZh` as strings. New profiles may omit the optional `affiliations` and `affiliationsZh` arrays. When present, the arrays have the same length, with the primary affiliation first and an empty string for each unavailable Chinese name.
- Label publication-based affiliations as such. For multiple units, display each English name followed by its Chinese name when available. For a single unit or no array, use the two original strings. Preserve verified current positions and leave conflicting records for manual review.
- A profile link or a shared publication alone makes the author card available. Show ORCID, Google Scholar, ResearchGate, OpenAlex, Scopus, Web of Science, LinkedIn, GRB Projects, CGU Pure, Institution and Personal website in that order. Skip missing links. `links.researchGate` and `links.cguPure` open individual profiles. `links.grbProjects` opens a name search that can include other researchers with the same name.
- `data/publications.json` stores the affiliation and author role associated with the specific publication.
- Keep the existing `authors` string array for backward compatibility and store structured details in `authorships`, `affiliations`, and `authorshipMetadata`.
- Source priority is manually verified data, Europe PMC/JATS, Crossref, OpenAlex, and explicitly enabled publisher HTML metadata.
- Never infer equal contribution from adjacent author order.
- Never infer a corresponding author from the final author position.
- API failures and empty responses must not erase existing verified values.
- `verified` means the structured fields are complete enough for automatic display and analytics; `partial` means one or more fields remain unknown; `manual` means a human-verified override is authoritative.
- Records with conflicting or incomplete source data must use `requiresManualReview: true` and list the unresolved fields.
- Generated HTML must be rebuilt from the authoritative JSON; individual files under `publications/` must not be edited manually.
- Generated-page authorship validation is routed by `publicationType`: international journals, Chinese journals and conference papers require the research-publication author row and applicable affiliation/role legends, while theses require their static Basic Information author-card markup and `CreativeWork` structured data. Unsupported output types must fail validation explicitly rather than inherit another type's rules or be skipped.
<!-- PUBLICATION_AUTHORSHIP_REQUIREMENTS_END -->

## Publication types and analytics scope — 3 August 2026

- `data/publications.json` remains the single source for all scholarly outputs; do not split it into separate files by type.
- Every output must have a unique `id`, `publicationType`, `documentType`, `language`, `peerReviewStatus`, and four explicit boolean `analytics` flags.
- Public presentation is divided into International Journal Publications, Chinese Journal Publications, and Conference Publications; Other and Unclassified sections appear only when records exist.
- Only records with `analytics.coreJournalCount: true` count toward the homepage core-publication number, Research-page peer-reviewed totals, and the default annual publication charts.
- JCR, journal IF, quartile, journal and publisher analytics use only `analytics.journalMetrics: true` records.
- FWCI is displayed or analyzed only for `analytics.fwci: true` records.
- Content-completeness requirements are type-aware. Conference and Chinese professional outputs are not automatically required to have Highlights or a Graphical Abstract.
- Academic Monitor must preserve source document type and language, propose an explainable publication type, show confidence and reason, and require a manually editable final type before a confirmed record is added.
- DOI-less outputs must use the stable `id` for detail-page slugs, anchors, sitemap entries, and duplicate validation.

## International collaboration analytics — 3 August 2026

- Every record in `data/publications.json` stores an `internationalCollaboration` object; the dashboard reads the saved decision and must not recalculate it on every page load.
- International collaboration requires at least one linked Taiwan author address and at least one linked non-Taiwan author address. Author names, nationality and journal country are never used as evidence.
- `needs-review` records are excluded from the collaboration-rate denominator. The denominator is `international + domestic`.
- A manually publisher-verified decision uses `manualOverride: true`. Manually corrected affiliations use `authorshipMetadata.manualAffiliations: true` and locked affiliation fields; automatic Crossref/OpenAlex refreshes must not append rejected affiliations again.
- Partner-country and partner-institution charts count each publication once per unique partner. Publication-level evidence, confidence, warnings and evaluation date remain downloadable as CSV.
- Impact comparisons are descriptive and do not claim that collaboration caused citation or FWCI differences.

## Website Insights traffic sources — 13 August 2026

- Website Insights retains the existing GA4 Traffic channels visualization based on `sessionDefaultChannelGroup`.
- A separate Top traffic sources table displays the GA4 `sessionSource` and `sessionMedium` values with sessions and active users for the last 28 days through yesterday.
- Source and medium values are preserved exactly as returned by GA4; they are not reclassified or converted to hyperlinks.
- The GA4 export stores up to 20 traffic sources ordered by sessions descending in the top-level `trafficSources` array of `assets/data/ga-summary.json`.
- The table remains readable on desktop, tablet and mobile. Missing or empty `trafficSources` data displays `No data` without preventing the rest of Website Insights from loading.
- A GA4 automatic update is complete only after the generated data is committed to the repository and deployment of that exact commit is confirmed by a `built` Pages build or a `completed/success` built-in `dynamic/pages/pages-build-deployment` run. Successful runs for other commits or other workflows never satisfy this check.
- A cancelled duplicate Pages run can temporarily report an `errored` build while a replacement deploys the same commit. The GA4 deployment check must continue polling for up to 180 seconds instead of failing on that first error. Persistent failure, cancellation or absent deployment results must still fail at the deadline, and API access errors must fail explicitly.

## Theses and dissertations — 13 August 2026

- The Publications page presents graduate theses in a separate `Theses & Dissertations` section while retaining `data/publications.json` as the single scholarly-output source.
- Thesis records require a stable ID, `publicationType: "thesis"`, an explicit doctoral or master's `documentType`, degree, institution, department, advisor, pages, language, bilingual title, bilingual abstract, bilingual keywords, and a verified institutional repository URL when available.
- Never create or infer a DOI, journal, ISSN, volume, issue, JCR quartile, impact factor, FWCI, OpenAlex work, Crossref record, Mendeley metric, or citation count for a thesis without a verified source.
- Every thesis has all four bibliometric analytics flags set to `false` and `analytics.excludeFromResearchAnalytics: true`. Adding or removing thesis display records must not change homepage publication counts, the research-publication total and core-journal total (currently 57 and 38 respectively), or any citation, journal, authorship, collaboration, FWCI, JCR, IF, publisher, quartile, co-author, corresponding-author or first-author analytics.
- Thesis detail pages are generator-owned, use Schema.org `CreativeWork`, and expose bilingual metadata plus the institutional repository link. They must not show empty or zero-valued journal/citation metric widgets.
- Thesis authors use the same `authors.json`-backed `AuthorCards` renderer and interaction behavior as every other scholarly-output detail page, including the existing `me` styling for Wei-Hao Chiu; no publication type may introduce a separate author-card implementation.
- Manually verified DOI-less thesis metadata is protected with `metadataSource: "manual_verified"` and `automationProtection.protected: true`; automated enrichment must preserve the record unchanged.
- Academic Monitor must suppress duplicate thesis candidates using repository URL or normalized title/year/publication type when DOI identity is unavailable.

## Verified publication addition — 23 October 2026

- Include DOI `10.1016/j.cej.2026.183177` as an international journal publication with all four standard bibliometric analytics flags enabled. The research-output/core-journal totals are now 41/38; the two theses remain excluded.
- Preserve the user-provided Abstract, four Highlights and original graphical abstract. Do not fabricate publisher keywords, equal-contribution statements, citation counts or missing bibliographic fields.

## Actions queue retention — 23 October 2026

- Every workflow using `website-content-write` must set `queue: max` and `cancel-in-progress: false` in its workflow-level concurrency block. Preserve serialized writes and retain pending updates within GitHub's 100-run queue limit.
- A new participant must adopt the same policy and update the concurrency regression test. Do not split this group into per-workflow groups to avoid cancellations, because these jobs write overlapping data and generated files.
- Verify the policy with multiple overlapping workflow runs, including Crossref and journal updates; inspect successful runs, resulting data commits and the deployed data rather than treating a cancelled run as an update.

## Curated academic news — 23 October 2026

- Homepage Latest News shows up to three manually curated updates, newest first, after metrics. View all news opens `news.html`; each complete entry has a stable story URL and historical hash-link compatibility. Primary navigation includes News between About and Research, linking to `news.html`.
- News source is `data/news.json`; rebuild through the SEO generator rather than editing generated news HTML. News does not add scholarly outputs or awards to analytics.
- Every current and future News story discussing a publication already recorded in `data/publications.json` must link directly to that publication’s individual `publications/<slug>.html` page. Store the manually verified record IDs in optional `relatedPublications`; link exact titles in the story text, or show an explicit Related publication link when the title is absent or differs. Each distinct paper needs its own link. Preserve existing award/source links, and do not infer a paper from a merely similar research topic or substitute the Publications index, an external DOI or a conference website for the individual local page. Unknown or duplicate IDs must fail generation before pages are written; add the link when a missing publication is verified and recorded.
- The SDSE 2026 Honorable Mention poster award is recorded in Awards (11 total), with a separate News entry and the user-provided poster-side group photograph. Publish neither certificate nor award-announcement slide. Preserve the full photograph composition and provide a compressed lazy-loaded preview, accessible caption and full-size link.
- Display 14–16 October 2026 explicitly as conference dates. Preserve certificate author order; do not infer photo identities, a ceremony date, unverified translations or a DOI.

## News archive performance and tone — 23 October 2026

- Award announcements use natural congratulatory language rather than certificate-verification prose. Preserve verified award names and collaborators; do not invent personal roles or identities.
- News copy uses concise first-person updates for Wei-Hao Chiu’s own participation. State the event or result directly, avoid repeated congratulations within a story and generic significance claims, and preserve formal titles, names, role distinctions, dates and source-attributed technical claims. Do not invent personal reactions or conversations.
- Homepage retains only the latest three summaries. Optional thumbnail links sit beside the text (140 px on desktop/tablet, 88 px on mobile), preserve the complete image composition and use a separate small WebP asset. Photo-free entries have no empty placeholder.
- Latest and annual archive pages contain at most 10 summaries each, with static Previous/Next links and year navigation. Full article text and display photos belong to individual story pages. Do not load all historical news JSON in the browser or implement pagination by hiding already-downloaded full stories.
- Preserve `news.html#<id>` links and existing navigation, analytics, award counts and SEO; include generated news URLs in the sitemap.

## TwIChE 2025 news — 23 October 2026

- Publish the user-confirmed 29–30 November 2025 Frontier Materials Research Group (FMRG) visit to the 72nd TwIChE annual meeting at NCKU in Tainan and congratulate Kun-Mu Lee and Wei-Hao Chiu on their Chemical Engineering Masterpiece Award. Preserve supplied attendee names without inventing English spellings.
- Use the conference group photo as the primary thumbnail, with both group and award-presentation photos on the full story. Optional additional photographs must not increase list-page image payloads. Reuse the existing award record without incrementing the award total.

## WCPEC-9 2026 news — 1 December 2026

- Include both posters listing Wei-Hao Chiu in the official WCPEC-9 author index: `3-1-AP-02`, “Coordination Dynamics of Green Solvents Tailor Solubility and Crystallization in Wide-Bandgap Perovskite Solar Cells,” on 16 November; and `3-2-BP-02`, “Performance and Stability of PVDF-HFP-Modified Perovskite Solar Cells under Space-Relevant Coupled Vacuum, Illumination, and Thermal Stress,” on 17 November. Distinguish co-authorship from Dr. Chiu's own presentation of the second poster (`PP0017` in the supplied photograph).
- Label 15–20 November 2026 as the conference period in Daejeon, South Korea. Preserve the complete supplied photograph, with separate metadata-free thumbnail/display assets and a full-resolution link. Cite the public official program without publishing private source documents. Use the existing curated News pipeline and retain independent publication/award counts and manually verified scholarly records.
- Enrich the two existing WCPEC-9 Conference Publications rather than adding duplicates. Display Poster, each verified presentation date/code and an official-program link in the Publications list and individual pages. Store dates/codes in optional `conference.presentationDate`/`presentationCode`; keep conference dates, bibliographic dates and abstract numbers distinct. The green-solvent poster is confirmed in the accepted program; only the photographed `3-2-BP-02` is marked Presented with Wei-Hao Chiu as presenting author and `PP0017` as its abstract number. Preserve original manuscript authors/affiliations, abstracts, protection and analytics flags, without fabricating proceedings publication, peer review or bibliometrics.

## CSET award reporting — 23 October 2026

- Include the official CSET 2023 Taiwan Innotech Bronze Medal report as news; label 28 December 2023 as the report publication date. Reuse the existing award without increasing counts.
- The TwIChE 2025 story keeps two celebratory paragraphs, naming both award recipients and thanking the supplied attendees. The 1 December 2026 Humanizer revision replaces the “A happy milestone for our team” opening with a direct first-person update. Keep the CSET source label dated 18 September 2025, the TwIChE official recipient-list link, November conference dates and photographs. The award record retains the work title.
- News page headers show the title without the generic research-updates subtitle; retain descriptive SEO metadata.

## Experience and Education logos — 23 October 2026

- Experience and Education show the eight user-supplied institution/company logos beside their corresponding records. Preserve original artwork, clip only surrounding whitespace, provide descriptive alt text, and keep marks proportional and readable on desktop/tablet/mobile. The NSP/URECO career record shows both company logos.

- The user-supplied FMRG logo appears on the existing Frontier Materials Research Group service card in Experience.

- Both Energies Guest Editor cards display the user-supplied Energies and MDPI logos; the wide Energies source uses the same whitespace-only CSS crop.

- About logo pairing audit: all three Chang Gung University career entries show its university logo, with the supplied CSET/CRST center logo where available. Each degree shows both its university and original department logo within the existing department link. NSP/URECO and both Energies/MDPI pairs remain present; FMRG and ITRI retain their own marks. No unprovided center or award logo is inferred.

## Funding and award logos — 23 October 2026

- `app.js` maps the existing agency/organization names to local logos without changing academic JSON: NSTC for two NSTC projects, TwIChE for the two chemical-engineering society awards, and the user-supplied year-neutral TIE logo for the 2023/2025 Innotech awards. Unmatched records retain their text layout. Logo images preserve proportions and accessible names on desktop/mobile; About and Projects version their CSS/JS URLs.
- NSTC artwork is the complete original header SVG from https://www.nstc.gov.tw/folksonomy/detail/95e64744-1e2e-42ed-8a16-1b95c91f21d5?l=ch (only `viewBox` attribute casing normalized); TwIChE artwork is https://www.twiche.org.tw/sites/default/files/logo-h.png, linked by https://www.twiche.org.tw/zh-hant. TIE artwork was supplied by the user. All assets reside in `assets/images/institutions/`.

## Chinese publication additions — 23 October 2026

- Add Materialsnet articles 51511 and 51512 as separately dated Chinese professional-review installments (2022-10-31 and 2022-11-02), and the Lawdata 537187 Vacuum Technology review (2021-06, 34(2), source-reported page 27). Preserve Chinese author names where verified English forms are unavailable; missing DOI/citation data stay empty. No full article text is republished.
- The supplied Airiti 2021 module-review URL already belongs to `10.29803/ce.202108_68(4).0006` and is not duplicated. Total outputs/research outputs become 46/44; core journal and journal-metric counts remain 38, and the two theses remain excluded. New Chinese records have all four bibliometric analytics flags false. Existing records and manual decisions are preserved.

- Source-verified new Chinese records are automation-protected. Citation-disabled records render no Google Scholar count badge in either static SEO cards or browser-rendered cards; unknown counts must not appear as zero.

## User-provided conference records — 23 October 2026

- Add 13 distinct user-supplied conference manuscripts from SDSE 2023/2025/2026, PESI 2026, TwIChE 2023/2025, IEDMS 2023, and the 18th FPG Applied Technology Seminar (2023). Keep the existing 2008 conference record; conference/overall/research counts become 14/59/57, with 38 core journal records and two excluded theses unchanged. Preserve manuscript author order, abstract, keywords and affiliation links; full-paper versus abstract labels describe supplied document types, without claiming proceedings publication or peer review. No journal DOI, citation count, JIF or FWCI is copied.
- Optional `conference` stores name/acronym, conference date range, location, official URL, presentation/acceptance status, abstract number and presenting author when explicitly evidenced. `sourceDocument` stores only a basename; source Office files, private local paths, login screenshots, template biographies and reviewer comments are not published. All new records are automation-protected. `build_seo.py` and shared `app.js` render matching conference information, preserving source/generator ownership. `sdse.png` is the user-supplied year-neutral conference logo, shared with matching award cards; TwIChE reuses the existing official mark.
- SDSE 2026 LMA is explicitly Accepted, Poster, abstract 00145, with Wei-Hao Chiu as presenting author, supported by the user screenshot and document legend. Other acceptance/presentation claims remain blank unless explicitly evidenced. Preserve Yan-Duo Lin as written in the 2023 SDSE HTM abstract and flag correspondence uncertainty. The Chinese laser-crystallization paper is authored by 陳思羽, Wei-Hao Chiu, Kun-Mu Lee; its asterisk has no explicit correspondence legend. Filename dates are not presentation dates. Preserve the independent existing FPG award record.
- Conference date sources: https://www.mcut.edu.tw/p/404-1000-75620.php?Lang=zh-tw ; https://2026.sdsemcut.com/site/mypage.aspx?lang=en&pid=25&sid=1708 ; https://sdse.mcut.edu.tw/p/406-1063-62228%2Cr1466.php?Lang=zh-tw ; https://polymers-int.org/ ; https://2023twiche.conf.tw/site/mypage.aspx?lang=cht&pid=901&sid=1494 ; https://iedms2023.nsysu.edu.tw/ ; https://iucc.mcut.edu.tw/p/406-1016-60038%2Cr11.php?Lang=zh-tw . TwIChE 2025 retains the previously verified 29–30 November conference dates.

## Selected conference additions and bilingual FPG names — 23 October 2026

- Add 13 user-selected manuscripts: IEDMS 2021 (2), 2021 TwIChE/68th annual meeting (2), A-COE 2023 (2), PVSEC-35 2024 (2), 19th FPG 2024 (1), 20th FPG 2025 (2), and WCPEC-9 2026 (2). Conference/overall/research-output totals become 27/72/70; core international journals remain 38 and theses remain 2. Retain stable event-specific IDs even where titles resemble other conference or journal outputs.
- FPG conference cards and detail pages explicitly display English and Traditional Chinese conference names, using optional `conference.nameEn` and `conference.nameZh`. Use the user-confirmed English name `19th Formosa Plastics Group Applied Technology Seminar`, adjusting the ordinal to 18th and 20th for the corresponding editions. Preserve existing public URLs and the independent award record.
- 2021 TwIChE retains its event branding but uses its actual conference dates, 6–7 January 2022. WCPEC-9 is scheduled for 15–20 November 2026 in Daejeon; a future event date does not prove completed presentation. Dates come from official event/organizer sources, never filenames.
- Preserve manuscript-specific authors, affiliations, abstracts and supplied keywords. Local abstract/poster author discrepancies are recorded as manual-review warnings; do not merge author lists. Keep missing bibliometrics and unverified acceptance/presentation fields empty, and protect all manually curated records from automated enrichment. Private source documents and local paths are not published.
- Date sources: https://www.electrochem.org/ecsnews/focus-issue-on-selected-papers-from-the-international-electron-devices-and-materials-symposium-2021-iedms-2021 ; https://www.twiche.org.tw/zh-hant/news/504 ; https://www.a-coe2023.com/ ; https://www.pvsec.org/pvsec35/index.html ; https://ord.mcut.edu.tw/p/406-1010-64658%2Cr1795.php?Lang=zh-tw ; https://iucc.mcut.edu.tw/p/406-1016-73617%2Cr11.php?Lang=zh-tw ; https://www.pvsec.org/conference/future-conference.html . WCPEC-9 uses the PVSEC organizer page because the formerly advertised event domain currently displays a parked-domain page.

## CGU Pure conference additions — 23 October 2026

- Added two source-verified proceedings records: ISOS 15 (2024, Berlin, 30 September–2 October) and EU PVSEC 2025 (Bilbao, 22–26 September). Preserve the distinct ordered author lists and institutional source URLs. Publication year is known; event dates remain conference metadata. DOI, abstract, presentation type, correspondence and per-author affiliation links remain unknown. Both records are automation-protected and excluded from bibliometric metrics; international collaboration remains unknown.
- Conference/overall/research-output totals are now 29/74/72; 38 core journals and two excluded theses remain unchanged. The existing generator creates `publications/isos-15-2024-pvdf-hfp-space-reliability.html` and `publications/eu-pvsec-2025-pvdf-hfp-space-reliability.html`, listing and discovery entries from the authoritative JSON and taxonomy.
- Static and browser conference labels distinguish proceedings papers, full manuscripts, extended abstracts and abstracts using the existing document type.


## Publication attention widgets — 23 October 2026

DOI-bearing research outputs display official PlumX PlumPrint and Altmetric donut widgets at the right of each article, with provider popovers and clickable details. DOI-less outputs and theses are excluded. Empty PlumX data and Altmetric records without mentions are hidden. DOI presence does not guarantee provider coverage. Preserve official metric values, labels and artwork, including available X-user counts, patent references and Mendeley readers. Mobile places widgets below article content; external service failures must leave publication content usable.

Independent DOI-bearing article pages must also show both attention widgets beside the bibliographic overview. Keep the abstract, highlights, graphical abstract and citation history at full width; stack widgets after the overview on mobile.

Attention widgets and author metadata must initialize in either order without duplicating the author-affiliation block.

Mobile centers the widget pair and opens PlumX popovers above the graphic; Altmetric popovers open above the donut. Desktop PlumX popovers open left. Resize updates the PlumX direction to avoid clipping on narrow screens.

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

- See AUTHORSHIP_PUBLISHER_AUDIT.md for the individual review of all 94 records, source links, blocked publisher pages and unresolved identity conflicts. Distinguish a readable publisher page, publisher-deposited full text, and an institutional copy of the published original; never describe a redirect or security interstitial as a successful review.
- Original per-article author order, affiliation links and explicit corresponding/equal-contribution notes take precedence over aggregated institution lists. Unstated equal contribution remains unknown. Preserve confirmed identities when a source-name conflict needs human confirmation, and retain the printed source name separately.
- Explicitly locked manual authorship and affiliation arrays must survive automatic updates unchanged, including unknown roles, empty emails and original-source provenance. Verified original affiliation text renders once in browser and static pages. Restoring omitted authors must also update stored copyable citations, legacy owner roles, structured metadata and pending author-directory entries.

## SSDM 2010 conference addition — 1 December 2026

- Add DOI `10.7567/ssdm.2010.p-14-13` as a protected English conference extended abstract, published on 23 September 2010, preserving the user-confirmed author order Wei-Hao Chiu, Kun-Mu Lee and Wen-Feng Hsieh. Use the official program for poster number P-14-13, the 22–24 September main conference period, and per-author Taiwan affiliations. Crossref includes 21 September in its event period; retain the program dates for the main conference.
- Retain unknown peer-review status, correspondence, equal contribution, full abstract, keywords and pages as unknown; do not copy the related 2011 journal paper or invent bibliometric values. All four bibliometric flags remain false; the collection now has 95 outputs, 93 research outputs, 49 conference records and 39 core journal records, with two theses excluded from research analytics.

## Collection-wide publication content verification — 1 December 2026

- Review content gaps across all 95 scholarly records, including fields previously unavailable from bibliography-only sources. Fill missing content only from the matching published original, publisher metadata, publisher-deposited open text, official conference source or verified research-group graphical abstract. Preserve existing supplied content, bibliographic identity, author order, manual locks, analytics and public URLs.
- Keep unavailable original content empty. A blocked request or missing download is not evidence that a publisher never supplied a field; only confirmed absence may change a pending field to `contentStatus: not-available`. Do not substitute article figures, journal covers, subject headings or another paper's content for missing original graphical abstracts or author keywords.
- Optional `abstractLabel` distinguishes `Publisher summary`, `Publisher excerpt` and `Official program summary` from an original full abstract. The SSDM 2010 program synopsis may be shown with its explicit label; its full extended abstract and author keywords remain unverified. An optional `graphicalAbstractSource` gives the original graphic a public source-credit link. Preserve field-specific evidence and previous provenance in `contentStatus.verifiedSource`; rebuild individual pages through `build_seo.py`.

## FMRG news and photographs (3 December 2026)

- Publish the three approved updates: the 5 December 2025 NSTC energy research meeting, the ChemComm inside front cover story, and SDSE 2024 participation. Keep the four existing stories and their dates, sources and photographs. Link each discussed publication to its existing individual page, and distinguish conference periods from announcement dates.
- Date and sort the ChemComm story by the article's first publication on 14 November 2023, as recorded by the Royal Society of Chemistry. Display `14 November 2023 · Article publication date`. Omit the FMRG announcement date from the story, caption and source labels; preserve the FMRG links and image credit.
- Include the corresponding FMRG photographs and ChemComm cover with complete composition, compressed local previews, full-resolution links, accessible descriptions and source credits. The cover illustrates the news story; it is separate from the article's graphical abstract and scholarly-output count. Attribute awards to their recorded recipients and identify people only when the source confirms them.
- The ChemComm story names the four verified corresponding authors: Kun-Mu Lee, Hsiao-Chi Hsieh, Shih-I Lu and Yan-Duo Lin. Preserve unknown author roles and all manually verified publication and award records.

## CSET thermal-management seminar — 3 December 2026

- Add the 25 November 2026 CSET seminar by Distinguished Prof. Huei Chu Weng (翁輝竹), director of Chung Yuan Christian University’s R&D Center for Thermal Management, hosted by CSET director Prof. Kun-Mu Lee (李坤穆). Summarize the owner’s saved Gmail notes on chip/rack/data-center cooling, bio-inspired flow channels, immersion cooling, CFD digital twins and experimental validation; retain attribution to the speaker and omit unverified numerical performance claims.
- Include all three supplied photographs with complete composition, compressed local previews, accessible captions and full-resolution links. The first-photo order is user-confirmed: Prof. Fang-Chyou Chiu (邱方遒), chair of Chang Gung University’s Department of Chemical and Materials Engineering; Wei-Hao Chiu; speaker Prof. Huei Chu Weng; and CSET director Prof. Kun-Mu Lee. Include the post-seminar photograph at 驛站 and the owner’s exact sentence: `We particularly liked the words on the wall: “Good Science Begins with Communication.”` This expresses the group’s agreement, as confirmed by the owner; do not guess the obscured quotation attribution. Keep the private Gmail message and full transcript out of public files.

## About professional membership — 10 December 2026

- Show a Professional Membership card in the Experience side stack before the first Guest Editor card, using the existing card style.
- Show one membership for `Taiwan Photonics Society` (`中華民國光電學會`), with the English name first and membership as `Life Member (永久會員)`. Both names refer to the same society.
- Keep membership separate from titles, employment and awards. Do not publish a member number, payment information or an unconfirmed effective date.
- Show the society's official logo on this card, preserving the complete artwork and its proportions, with descriptive alt text and responsive sizing.
- Link `Visit TPS website ↗` to `https://www.photonics.org.tw/en/` in a new tab.

## About 審稿期刊（2026-12-15）

- Review Activity 只出現在 About 的兩張 Guest Editor 卡片下方、Education 之前。卡片與頁面內容同寬，桌機目前一排顯示 11 本，手機每排 3 本。期刊增加時自動換行。
- 按英文刊名排序，每本期刊只顯示一張等比例縮放的本機 logo。保留完整刊名作為替代文字，圖片載入失敗時顯示刊名。不另列刊名、次數、年份或 ORCID 連結。
- 以電子 ISSN 去重。首次核對的 9 本來自 ORCID，Web of Science 另補 Condensed Matter（`2410-3896`）與 Journal of Materials Chemistry C（`2050-7534`）。ORCID 的每日比對由站外檢查負責。遇到未知 ISSN，先停止寫入並回報，待本人確認後再新增。保留人工確認的期刊，瀏覽器不查詢 ORCID。

## 作者目錄、分析與連結（2026-12-10）

- Publication Insights 的 Collaborator 與 Pending 統計使用作者 id，透過 `authors.json` 的姓名、中文姓名及別名對應。姓名正規化必須保留 Unicode 字母；同一作者在同一篇出現不同寫法時只計一次。姓名衝突不得自動判為同一人。保留作者卡、CSV、搜尋、年份與主題篩選及學位論文排除規則。
- 作者合併須保留已確認資料與來源，更新 publication 參照後才移除重複條目。只依人工報告的 exact 值更新驗證狀態、日期與個人識別資料；不得用預期統計反推身分或補入同名者的 ORCID。
- 指定的四個 MDPI PDF 移除 `version` query 參數；Unpaywall 更新須保留此修正及其他 query 參數。SDSE 2025 的活動連結使用 `https://www.mcut.edu.tw/p/404-1000-75620.php?Lang=zh-tw`。首頁服務 logo 使用無空白檔名。
- `10.1021/jp805239k` 與 `10.1002/advs.77623` 的人工 `domestic` 判定保留 `manualOverride: true`，不得因錯誤 OpenAlex 機構資料重新分類。國際合作統計讀取已保存的判定，人工校正保留來源與評估日期。

### 共同發表與 BEMS 作者列表（2026-12-15）

- 作者卡與列表共用同一份計數。每篇須有 `wei-hao-chiu` 共同署名，每位作者依 ID 計一次。總篇數為國際期刊（`international-journal`）、中文期刊（`chinese-journal`）和研討會（`conference`）之和。略過學位論文及 `analytics.excludeFromResearchAnalytics` 為真的紀錄。
- 作者卡先顯示姓名、職稱、單位、聯絡方式和個人連結，再列出與邱偉豪共同發表的論文及共同發明的專利。論文區用四個方塊並列總篇數及三類篇數，保留 0。
- 有共同專利時，在論文下方顯示「Patents co-invented with Wei-Hao Chiu」。專利文件依識別碼去重，文件數與家族數分列在兩個等寬方塊，沿用論文方塊的樣式。邱偉豪本人的卡片略過共同發表區，專利標題用「Patents」。
- 從 BEMS 及後台導覽開啟「作者列表」。維持隱藏網址與 `noindex`，不加公開入口。欄位覆蓋率以全庫為分母，列表及 CSV 排除本人。中文單位有一項即計入覆蓋率，有任何一項缺譯時也列入缺項篩選。計數為 0 仍屬有效值。
- 預設按共同發表總篇數降冪排列。點欄名可選升冪或降冪、搜尋及勾選值或空白，可跨欄篩選並搭配姓名、別名、pending 及缺少欄位。缺值顯示灰色「—」。手機可在表格內左右捲動。
- CSV 保留畫面上的欄位順序、篩選條件和排序，以 UTF-8 BOM 輸出。勾選符號匯出為實際網址，單位、電子郵件及電話保留內容。缺值留空，不新增評分或待裁決表。

## 計畫紀錄（2026-12-11）

- 納入使用者確認的低軌衛星鈣鈦礦太陽能電池與模組計畫：`NSTC111-2223-E182-001-MY4`、共同主持人、2022-08-01 至 2026-07-31、已結案、總經費 NT$8,978,000。保留兩項校內計畫，計畫總數為五項。
- `fundingScope: "total"` 表示完整期間的總經費，不能標為 GRB 本期經費；經費來源與註記保留於 JSON。GRB 自動同步只補空白欄位，不得以單一年度的資料覆蓋已確認的期間、角色與經費。首頁計畫數由同一份 JSON 產生。
- GRB 基本資料驗證接受既有計畫編號的 `-MY4` 等多年度後綴，後綴必須是 `-MY` 加無前置零的正整數。其餘欄位仍依既有固定格式驗證。

## JSAP 2025 秋季會議摘要（2026-12-12）

- 海報 `8p-P01-38` 使用穩定 ID `jsap-2025-autumn-8p-p01-38`，列入 2025 年會議出版品，文件類型為 `conference-extended-abstract`。保留人工鎖定的作者順序與單位，Wei-Hao Chiu 為第三作者，Kun-Mu Lee 為通訊作者。
- 詳細頁的 `Official abstract PDF` 連回原出版來源，供讀者查閱書目、印刷頁碼與作者單位。發表人 Yu-Xian Lee 與海報日期 2025-09-08 依正式議程，摘要集發行日 2025-08-26 依學會公告。

## 科學上下標（2026-12-12）

- 全站可見科學內容使用一致的上下標，包括標題、摘要、Highlights、關鍵詞、卡片、圖說、表格及可存取圖表標籤。HTML 正文用語意化 `sub`／`sup`；不支援 HTML 的標籤用可表示該索引的 Unicode。作者地址與角色的上下標另由既有功能管理。
- 依同 DOI 的出版社原文、正式全文、XML 或出版社註冊資料核對。來源不清楚時保留原文，記錄頁面、表達式與原因。不得全域轉換數字、正負號或任意推定樣品名稱的下標。
- 來源與 SEO、搜尋、分享、引用匯出保留純文字。可選的 `scientificNotation.expressions` 及共用規則只接受文字與受控 sub／sup 葉節點，文字仍須跳脫；不得關掉整欄 escape 或接受原始 HTML。保留 DOI、id、slug、錨點、PMID／PMCID、網址、檔名、作者索引及已確認資料。
- 新匯入與自動更新沿用共用 renderer。重建不得遺失科學排版、疊加上下標或改動正文數值；須測試無 DOI 新紀錄、Unicode、危險節點拒絕、編號及路徑保護，並比對靜態頁與 JavaScript 載入後的結果。
- 本輪從 sitemap、導覽、生成紀錄及 HTML 清冊檢查全站，保留逐頁結果、未核實項目、前後對照與本機預覽。更新 GitHub 前須取得使用者明確授權，並依備份、測試與部署驗證流程執行。
