import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { FileTemplateEngine } from '@nestjs/mail';

// The real layouts, copied next to a probe template, rendered as the mailer renders them.
describe('mail layout', () => {
  let dir: string;
  let engine: FileTemplateEngine;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'alias-mail-'));
    for (const file of ['layout.html', 'layout.ru.html', 'layout.uk.html']) {
      cpSync(join(import.meta.dirname, 'templates', file), join(dir, file));
    }
    writeFileSync(join(dir, 'probe.html'), '<p>{{ message }}</p>');
    engine = new FileTemplateEngine({ dir, layout: 'layout' });
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const render = async (locale: string | undefined) => {
    const output = await engine.render('probe', { message: 'Hello' }, { locale });
    // Whitespace collapsed: Prettier wraps the templates' text across lines.
    return (typeof output === 'string' ? output : output.html).replace(/\s+/g, ' ');
  };

  it.each([
    ['en', 'en', 'this address was used on Alias Online'],
    ['ru', 'ru', 'Если это были не вы'],
    ['uk', 'uk', 'Якщо це були не ви'],
    [undefined, 'en', 'this address was used on Alias Online'],
  ])('wraps the mail in the %s layout', async (locale, lang, footer) => {
    const html = await render(locale);

    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain('<p>Hello</p>');
    expect(html).toContain(footer);
  });

  it('escapes values from the mail', async () => {
    const output = await engine.render(
      'probe',
      { message: '<script>x</script>' },
      { locale: 'en' },
    );
    const html = typeof output === 'string' ? output : output.html;

    expect(html).not.toContain('<script>');
  });
});
