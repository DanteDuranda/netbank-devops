import { en } from './en';
import { hu } from './hu';

function keys(node: object, prefix = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null ? keys(value, `${prefix}${key}.`) : [prefix + key]
  );
}

describe('fordítások', () => {
  it('a magyar és az angol szövegtár kulcsai megegyeznek', () => {
    expect(keys(hu).sort()).toEqual(keys(en).sort());
  });
});
