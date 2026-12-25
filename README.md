# Med6 Hub | Sixth Year Blueprint

**Developed by Zain Basim**

[افتح التطبيق · Open Med6 Hub](https://oxyzain.github.io/med6-blueprint-hub/)  ·  [الملاحظات · Feedback](https://github.com/oxyzain/med6-blueprint-hub/issues)

إذا بدأت الدراسة على عنوان سابق، صدّر نسخة من «ملفي» هناك ثم استوردها في هذا الموقع. راجع تعارضات البيانات قبل تأكيد الدمج.

تطبيق دراسة لطلبة المرحلة السادسة في كليات الطب العراقية. يعمل كضيف ويحفظ التقدّم محلياً. تشمل نسخة 2024–2025 ما مجموعه 336 وحدة دراسة. لكل مادة نسبتها الخاصة. راجع كليتك لأي تحديثات أحدث.

A static, Arabic-first progressive web app for Iraqi sixth-year medical students. It is an independent educational checklist. It contains no patient data, exam predictions, official practice bank, tracking scripts or ads.

## Getting started

Open the deployed site once online. Go to Profile to check offline readiness. On iPhone use Safari, Share, Add to Home Screen and enable Open as Web App when offered. On Android use Chrome, its menu, then Install or Add to Home screen. Open the installed copy while connected once. Check that it opens offline before travel. Browser storage can be evicted, so keep backups.

Select a card, expand a group, and check only a topic you have studied. Open the title for Arabic labels, original English, source page, confidence, notes, revision and time estimate. The home page suggests a topic. Enter dates and available minutes in Planner, preview the week, then add it. No countdown is supplied by default.

## Edition and attribution

[Full data audit](docs/DATA-AUDIT.md) · [Versioned dataset](dist/blueprint.v1.json) · [Operations and security](docs/OPERATIONS.md)

The four Iraqi medical assessment blueprints for 2024–2025 supplied by the owner are the sole source of topic grouping and exam weights. The original attachments and personal credits from them are excluded. The English display normalization and Arabic labels are editorial. This is an independent study aid.

| Subject | Units | Coverage |
|---|---:|---|
| Internal Medicine | 108 | Count and printed question ranges |
| Surgery | 113 | Individual weights plus fully completed shared groups |
| Pediatrics | 60 | Exact questions out of 100 |
| Obstetrics & Gynecology | 55 | 27 obstetrics rows and 28 gynecology rows, each branch worth 50% |

Count progress separately by subject. Branch totals derive from leaves. The optional overall metric uses the unweighted mean of four percentages. A 0–1 question range stays a range. A shared 18% provides no partial confirmed credit. Review logs, practice, timers and planner entries never complete a topic.

## Development

Requires Node.js 24. The committed dist folder runs without installing dependencies. Serve it over HTTPS or localhost. No runtime build service, remote fonts or authentication library is required to start the personal tracker.

```sh
npm test
node tools/audit.js
npm run build
python3 -m http.server 8080 --directory dist
```

For the optional database and browser suites, run `npm ci`, then `npm run test:db` to use a disposable in-memory PostgreSQL instance and `npm run test:ui` to generate isolated browser fixtures. Open `/__qa/browser.html` on the local development host. Verify PASS and empty axe violation arrays. Clean the fixtures with `node tools/browser-fixture.js --clean` before a build. The worker in that fixture returns an error for network fallbacks in its application scope. Run on an isolated local origin only. The tests write to a distinct test database. Do not run tests on a student's installed app.

The optional Google sign-in library is vendored. Regenerate it with `npm run bundle:auth` after reviewing pinned dependencies and licenses. Font assets use Cairo Arabic and Manrope Latin, with licenses bundled under dist/assets. The app mark, interface icons and medical book artwork are original SVGs.

## Deployment

This project uses the independent public med6-blueprint-hub repository. For a new installation, enable GitHub Pages with GitHub Actions as source and push this project to main. Use the supplied workflow or run it manually after enabling Pages. Its repository-name and visibility guards prevent a push from publishing over the fifth-year project. Only dist goes in the Pages artifact. Relative URLs and hash navigation support the repository subpath. No token or password is needed in application code. Keep the hosting provider's local metadata out of GitHub.

Release default is guest mode. The optional Supabase integrations are deliberately disabled until identity-provider setup and independent sign-in checks are complete. The database tests exercise two isolated identities, roles and transactional access rules. They do not establish a real Google login. See the operations guide before enabling social features.
