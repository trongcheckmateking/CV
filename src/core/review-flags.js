import { distance } from './people-search.js';

// Annotate the review copy only. Keep all notification times in the evaluator.
export class ReviewFlags {
  previous = new Map();
  step(t, { visible, events, ambiguous }, selected) {
    const prior = this.previous;
    const recent = (p) => p && t > p.t && t - p.t <= 0.4 + 1e-6;
    this.previous = new Map(visible.map(({ id, body }) => [id, { t, body }]));
    for (const [id, p] of prior) if (!this.previous.has(id) && recent(p)) this.previous.set(id, p);

    const previous = this.landing;
    this.landing = null;
    const falls = events.filter((e) => e.kind === 'fall');
    const single = visible.length === 1 && !ambiguous && falls.length === 1;
    return events.map((e) => {
      if (e.kind !== 'fall') return e;
      const v = visible.find((v) => v.id === e.person);
      if (e.mode === 'tilt' && v) {
        const p = prior.get(v.id),
          b = v.body;
        if (recent(p) && b.up > 0.8 && b.knee?.y > 1 && b.length > 2 * p.body.length)
          return {
            ...e,
            detail:
              'Cần kiểm tra lại. Mô hình đặt gối ngoài khung hình và chiều dài thân tăng đột ngột. ' +
              e.detail,
          };
      }
      // Only pair consecutive observations. A missing or ambiguous sample
      // cancels the pairing, even if the original track later returns.
      if (!single) return e;
      const { id, body } = visible[0];
      if (body.up > -0.8) return e;
      if (e.mode === 'landing' && e.person === id) this.landing = { t, id, body, at: e.at };
      if (
        e.mode === 'backward' &&
        e.person == null &&
        recent(previous) &&
        previous.id === id &&
        e.start >= previous.at - 1e-6 &&
        selected?.up < -0.8 &&
        distance(selected, body) < 0.25 * body.length &&
        distance(body, previous.body) < 0.5 * Math.min(previous.body.length, body.length)
      )
        return { ...e, repeatOf: previous.at };
      return e;
    });
  }
}
