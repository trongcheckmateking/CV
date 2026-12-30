import { readFileSync, writeFileSync } from 'node:fs';
import { results, variants } from './report-recovery.js';
import { audit } from './audit-recovery.js';

// Export only counts. Pool the three disjoint participant groups of Trial1.
function aggregate(groups) {
  const sets = groups.map(results);
  return variants.map((k) =>
    [1, 2].map((c) => {
      const id = '5-c' + c;
      const sum = (key, activity) =>
        sets.reduce((n, s) => {
          const x = activity ? s[k].activities[id + '-a' + activity] : s[k].groups[id];
          return n + x[key];
        }, 0);
      const falls = (activity) =>
        ['strict', 'timed', 'tp']
          .map((m) => sum(m, activity))
          .concat(sum('tp', activity) + sum('fn', activity));
      const alarms = (activity) => [sum('fp', activity), sum('fp', activity) + sum('tn', activity)];
      return [falls(), falls(5), alarms(9), alarms(8), alarms()];
    }),
  );
}
const sets = [['prior', 'new', 'unseen'], ['t2'], ['t3']].map(aggregate);
const sizes = sets.map((s) => s[0][0][0][3] + s[0][0][4][1]);
if (String(sizes) !== '134,36,35') throw Error('Cần đúng ba nhóm của báo cáo 0.13.');
const html = readFileSync(new URL('recovery-template.html', import.meta.url), 'utf8');
const data = { sets, gaps: Object.values(audit()) };
writeFileSync(
  'dist/SafeVision-0.13-results.html',
  html.replace(/['"]__COUNTS__['"]/, JSON.stringify(data)),
);
