import json
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from update_grb_projects import UpdateError, merge_known_project, parse_plan_html


def plan_html(number):
    return f"""<html><body>
    <div class="planTitle">測試多年度鈣鈦礦研究計畫
      <span class="planTitleen">Test Multi Year Perovskite Research Project</span>
    </div><table>
      <tr><th>計畫系統編號</th><td>PB11408-0001</td></tr>
      <tr><th>計畫編號</th><td>{number}</td></tr>
      <tr><th>主管機關</th><td>國家科學及技術委員會</td></tr>
      <tr><th>本期研究期間</th><td>11408 ~ 11507</td></tr>
      <tr><th>本期經費(千元)</th><td>1,200千元</td></tr>
      <tr><th>執行機構</th><td>長庚大學</td></tr>
      <tr><th>研究人員</th><td>測試研究人員</td></tr>
    </table></body></html>"""


class GrbProjectTests(unittest.TestCase):
    def test_single_and_multi_year_numbers_parse_with_the_annual_period(self):
        for number in ("NSTC114-2622-E182-006", "NSTC111-2223-E182-001-MY4"):
            with self.subTest(number=number):
                record = parse_plan_html(plan_html(number), "https://www.grb.gov.tw/search/planDetail?id=18135893")
                self.assertEqual(record["number"], number)
                self.assertEqual(record["startDate"], "2025-08-01")
                self.assertEqual(record["endDate"], "2026-07-31")
                self.assertEqual(record["fundingAmountTwd"], 1_200_000)

    def test_malformed_multi_year_suffixes_remain_rejected(self):
        for suffix in ("-MY", "-MY0", "-MY04", "-MY4-extra", "-OTHER4"):
            with self.subTest(suffix=suffix):
                with self.assertRaisesRegex(UpdateError, "plan number"):
                    parse_plan_html(plan_html("NSTC111-2223-E182-001" + suffix), "https://www.grb.gov.tw/search/planDetail?id=18135893")

    def test_annual_sync_preserves_the_confirmed_total_period_funding_and_role(self):
        projects = json.loads((ROOT / "data/projects.json").read_text(encoding="utf-8"))
        project = next(row for row in projects if row.get("number") == "NSTC111-2223-E182-001-MY4")
        annual = parse_plan_html(plan_html(project["number"]), project["grbSourceUrl"])
        merged, changed = merge_known_project(project, annual, {"url": annual["url"]})
        for field in ("titleEn", "titleZh", "startDate", "endDate", "startYear", "sortDate", "period", "status",
                      "role", "roleZh", "fundingAmountK", "fundingAmountTwd", "fundingScope", "fundingSource", "fundingNote"):
            with self.subTest(field=field):
                self.assertEqual(merged[field], project[field])
                self.assertNotIn(field, changed)


if __name__ == "__main__":
    unittest.main()
