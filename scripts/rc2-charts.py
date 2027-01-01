from report_charts import read, figure

clips = read('RC2-UP-Fall.csv')
groups = [('test', '1'), ('test', '2'), ('fresh', '1'), ('fresh', '2')]
values = {'RC1': [], 'RC2': []}
counts = []
for key, camera in groups:
    positives = [r for r in clips if (r['set'], r['camera'], r['fall']) == (key, camera, '1')]
    counts.append(len(positives))
    for version in values:
        def hit(r):
            return any(float(r['start_s']) <= float(t) <= float(r['end_s'])
                       for t in r[version+'_alerts_s'].split())
        values[version].append([sum(map(hit, positives))])
figure('RC2-Phat-hien', ['Chuỗi cũ · Góc 1', 'Chuỗi cũ · Góc 2', 'Bổ sung · Góc 1',
                         'Bổ sung · Góc 2'], counts, values, 'Ca đúng trong nhãn / số ca ngã')

runs = read('RC2-Toc-do.csv')
values = {v: [[int(r['processed']) for r in runs if r['version'] == v and r['clip'] == clip]
              for clip in ['fall-demo', 'fall-company']] for v in ['RC1', 'RC2']}
assert len(runs) == 12 and all(len(a) == 3 for series in values.values() for a in series)
figure('RC2-Toc-do', ['Một người', 'Nhiều người'], [40, 40], values,
       'Khung đã phân tích · Trung vị và khoảng đo')
