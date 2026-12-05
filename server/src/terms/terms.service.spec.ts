import { RepositoryFactory } from '../common/persistence.module';
import { TermsService } from './terms.service';

const newService = () => new TermsService(RepositoryFactory.inMemory());

describe('TermsService', () => {
  it('matches All, Current, name and id', async () => {
    const terms = newService();
    const past = await terms.create({ name: 'SS24', start: '2024-04-01T00:00:00Z', end: '2024-09-30T00:00:00Z' });
    const current = await terms.create({ name: 'WS24', start: '2024-10-01T00:00:00Z' });
    const now = new Date('2024-12-01T00:00:00Z');
    expect(await terms.match('All', now)).toHaveLength(2);
    expect(await terms.match('Current', now)).toEqual([current]);
    expect(await terms.match('SS24', now)).toEqual([past]);
    expect(await terms.match(past.id, now)).toEqual([past]);
  });

  it('rejects terms that end before they start', async () => {
    expect(() => newService().create({ name: 'x', start: '2024-02-01', end: '2024-01-01' })).toThrow();
  });
});
