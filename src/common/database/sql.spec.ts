import { sqlStringList } from './sql.js';

describe('sqlStringList', () => {
  it('quotes each value and joins them with commas', () => {
    expect(sqlStringList(['player', 'admin'])).toBe(`'player', 'admin'`);
  });

  it('escapes single quotes', () => {
    expect(sqlStringList(["it's"])).toBe(`'it''s'`);
  });
});
