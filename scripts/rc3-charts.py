from report_charts import read, figure

clips = read('RC3-Su-kien.csv')
for title, series in [
    ('Phat-hien', [('fresh','UP-Fall bổ sung'), ('pixels','UP-Fall cũ'),
                   ('home','Le2i nhà ở'), ('coffee','Le2i phòng nghỉ')]),
    ('Thieu-sang', [('fresh','Sáng bình thường'), ('dark','Làm tối'),
                    ('boost','Tối, có bù sáng'), ('fresh-gap','Mất 3 mẫu tư thế')])
]:
    values = {'RC2': [], 'RC3': []}
    counts = []
    for key, _ in series:
        positives = [r for r in clips if r['set'] == key and r['fall'] == '1']
        counts.append(len(positives))
        for version in values:
            def hit(r):
                return any(float(r['start_s']) <= float(t) <= float(r['end_s'])
                           for t in r[version+'_alerts_s'].split())
            values[version].append([sum(map(hit, positives))])
    figure('RC3-'+title, [label for key, label in series], counts, values,
           'Ca đúng trong nhãn / số ca ngã')

runs = read('RC3-Toc-do.csv')
values = {v: [[int(r['processed']) for r in runs if r['version'] == v and r['clip'] == clip]
              for clip in ['fall-demo', 'fall-company']] for v in ['RC2', 'RC3']}
assert len(runs) == 12 and all(len(a) == 3 for series in values.values() for a in series)
figure('RC3-Toc-do', ['Một người', 'Nhiều người'], [40, 40], values,
       'Khung đã phân tích · Trung vị và khoảng đo')
