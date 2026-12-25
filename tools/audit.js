import {readFileSync,writeFileSync} from 'node:fs'
const {subjects,version,edition}=JSON.parse(readFileSync('dist/blueprint.v1.json'))
const groupRows=s=>s.groups.flatMap(g=>g.rows)
const metric=r=>r.questions?(r.questions[0]===r.questions[1]?r.questions[0]:r.questions.join('–'))+' Q':r.percent?r.percent+'%':'shared'
let out=`# Med6 Hub · Blueprint audit

**${edition} · ${version} · 17 source pages · 336 independent study units**

| Subject | Pages | Study units | Printed exam basis |
|---|---:|---:|---|
| Internal Medicine | 4 | 108 | Questions per numbered row, including ranges |
| Surgery | 8 | 113 | 100 items, 100% |
| Pediatrics | 2 | 60 | 100 questions, 100% |
| Obstetrics & Gynecology | 3 | 55 | 50% obstetrics plus 50% gynecology |

The checklist follows the Iraqi sixth-year assessment blueprints supplied by the project owner. Medicine identifies the Committee of Colleges of Medicine in Iraq. Surgery and Medicine print academic year 2024–2025. The obstetrics and gynecology document prints 5-3-2025. The pediatric text has no independent year. Its edition follows the supplied file set. Check your college for later revisions.

## How to read the units

Each numbered topic or unnumbered leaf row is one study unit. A group of conditions in one row stays together. Identifiers combine subject, category code and printed number or an immutable page and slot for unnumbered material. The no field is null when the row has no printed number. No generated number is displayed as official. Text is transcribed with whitespace collapsed. Separate English display names normalize obvious typographical errors. Arabic labels and search aliases are editorial.

## Findings

- Medicine pages 1–4 cover 1–26, 27–66, 67–105 and 106–108. Only five category totals are printed. The dermatology total appears on page 4. Infectious diseases prints 10 questions but the 11 minima total 11. Both observations are preserved. There is no inferred paper total, midpoint or weighted medicine percentage.
- Medicine row 2 has an isolated L beside the number. Row 8 ends with an ampersand. Row 45 prints Megaloplastic. Row 60 ends at Vitamin with no type. Row 63 has a spelling error. Row 83 has a stray mark after 1, transcribed in printedQuestions and interpreted as 1. Original category and row strings retain the medical wording.
- Surgery page 1 is the summary. General Surgery has 57 numbered topics across ten shared groups on pages 2–3. The shared values total 40%. Orthopedics and urology on page 4 total 38%. Page 5 accounts for the remaining 22%. Its merged cells span all three neurosurgery rows and both eye rows. In total 44 percentage points use complete-group rules, 56 are individually weighted. Pages 6–8 explain single best answer writing, with a clinical example. They add no study rows. The easy, medium and difficult proportions on page 1 are 30%, 50% and 20%.
- Pediatrics infectious diseases continues on page 2 from row 5. Growth and development has only a heading with 3 questions and is one unit. Others consists of five unnumbered rows. All 14 question subtotals agree with the printed percentages out of 100.
- Obstetrics has 27 rows and gynecology has 28. Birth and labour continues on page 2. Urogynecology continues on page 3. The third benign row includes the continuation about the vagina. Infertility is a single unnumbered 2% unit. The headings and words OBSTEYRICS, Intersix and Endometrosis are normalized for display. All item percentages refer to the full paper.
- Completion and confirmed coverage measure checklist activity. They cannot predict an examination grade.

`
for(const s of subjects){
 out+=`## ${s.en}

${s.source} · ${groupRows(s).length} study units

| Branch | Group | Pages | Units | Printed total | Rows in source order |
|---|---|---|---:|---|---|
`
 for(const g of s.groups){
  const b=s.branches.find(b=>b.id===g.branch),pages=[...new Set(g.rows.map(r=>r.page).concat(g.totalPage||[]))]
  out+=`| ${b?b.en+' '+b.percent+'%':'—'} | ${g.en} | ${pages.join('–')} | ${g.rows.length} | ${g.percent?g.percent+'%':g.totalQuestions?g.totalQuestions+' Q':'—'} | ${g.shared?'Shared across all rows':g.rows.map(metric).join(', ')} |
`
 }
 out+='\n'
 for(const g of s.groups){
  out+=`### ${g.en}

| Page | Printed no. | Topic | Exam contribution |
|---:|---:|---|---|
`
  for(const r of g.rows)out+=`| ${r.page} | ${r.no??'—'} | ${r.en} | ${g.shared?'Group '+g.percent+'%':metric(r)} |
`
  out+='\n'
 }
}
writeFileSync('docs/DATA-AUDIT.md',out)
