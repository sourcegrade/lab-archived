import { TermsService } from './terms.service';

describe('TermsService', () => {
  it('matches All, Current, name and id', () => {
    const terms = new TermsService();
    const past = terms.create({ name: 'SS24', start: '2024-04-01T00:00:00Z', end: '2024-09-30T00:00:00Z' });
    const current = terms.create({ name: 'WS24', start: '2024-10-01T00:00:00Z' });
    const now = new Date('2024-12-01T00:00:00Z');
    expect(terms.match('All', now)).toHaveLength(2);
    expect(terms.match('Current', now)).toEqual([current]);
    expect(terms.match('SS24', now)).toEqual([past]);
    expect(terms.match(past.id, now)).toEqual([past]);
  });

  it('rejects terms that end before they start', () => {
    expect(() => new TermsService().create({ name: 'x', start: '2024-02-01', end: '2024-01-01' })).toThrow();
  });
});
