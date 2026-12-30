// Export counts only. Keep raw images and pose tracks on the evaluation machine.
import { readFileSync, writeFileSync } from 'node:fs';
import { study } from './people-study.js';
import { configurations, evaluatePeople } from './report-people.js';
import { auditPeople } from './audit-people.js';
const compact = (r) =>
  configurations.map((k) => {
    const { groups, activities, short } = r[k];
    return [1, 2].map((c) => {
      const id = '5-c' + c;
      return [
        groups[id],
        activities[id + '-a5'],
        short[id],
        activities[id + '-a8'],
        activities[id + '-a9'],
      ];
    });
  });
const trial = study(2);
if (trial.missing.length) throw Error('Bảng đối chiếu cần đủ 36 cặp.');
const data = {
  sets: [trial, ...['prior', 'new', 'unseen'].map((k) => evaluatePeople(k))].map(compact),
  location: [1, 2].map(auditPeople),
};
const html = readFileSync(new URL('people-template.html', import.meta.url), 'utf8');
const counts = /['"]__COUNTS__['"]/;
if (!counts.test(html)) throw Error('Thiếu vị trí để chèn số liệu.');
writeFileSync('dist/SafeVision-0.12-results.html', html.replace(counts, JSON.stringify(data)));
