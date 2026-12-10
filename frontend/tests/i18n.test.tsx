import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LanguageProvider, translateValue, useLanguage } from '../src/i18n';
import fa from '../src/locales/fa.json';
import { intelligenceNavigation, navigation, evidencePrinciples } from '../src/navigation';

function LanguageProbe() {
  const { language, toggleLanguage, t } = useLanguage();
  return <><button onClick={toggleLanguage}>Toggle</button><output>{language}</output><h1>{t('Overview')}</h1><p>{t('Explore {name}', { name: t('Models') })}</p></>;
}

describe('Explicit React localization', () => {
  it('translates interface messages, interpolates values and leaves authored content unchanged', () => {
    expect(translateValue('Overview', 'fa')).toBe('نمای کلی');
    expect(translateValue('Explore {name}', 'fa', { name: 'مدل‌ها' })).toBe('کاوش مدل‌ها');
    expect(translateValue('{count} active', 'fa', { count: 3 })).toBe('3 فعال');
    expect(translateValue('Explore {name}', 'en', { name: 'Models' })).toBe('Explore Models');
    const authored = 'A private provider response, with JSON: {"Overview": "Models"}';
    expect(translateValue(authored, 'fa')).toBe(authored);
    expect(translateValue('missing {variable}', 'fa')).toBe('missing {variable}');
    expect(translateValue('constructor', 'fa')).toBe('constructor');
    expect(translateValue('toString', 'fa')).toBe('toString');
    expect(translateValue('{toString}', 'fa')).toBe('{toString}');
    expect(translateValue('Request failed (502)', 'en')).toBe('Request failed (502)');
    expect(translateValue('Request failed (502)', 'fa')).toBe('درخواست ناموفق بود (502)');
    expect(translateValue('Provider diagnostic: Request failed (502)', 'fa')).toBe('Provider diagnostic: Request failed (502)');
    expect(translateValue('Experiment exceeds the 100-run safety limit', 'fa')).toBe('آزمایش از سقف ایمنی 100 اجرا فراتر می‌رود');
    expect(translateValue('Provider returned HTTP 429', 'fa')).toBe('ارائه‌دهنده وضعیت HTTP 429 برگرداند');
    expect(translateValue('Provider returned HTTP 400 [type=upstream_error]', 'fa')).toBe('ارائه‌دهنده وضعیت HTTP 400 برگرداند [type=upstream_error]');
    expect(translateValue('Provider returned HTTP 400 [type=invalid_request_error; code=unsupported_parameter; param=max_tokens]', 'en')).toBe('Provider returned HTTP 400 [type=invalid_request_error; code=unsupported_parameter; param=max_tokens]');
    expect(translateValue('Provider diagnostic: Provider returned HTTP 400 [type=upstream_error]', 'fa')).toBe('Provider diagnostic: Provider returned HTTP 400 [type=upstream_error]');
    expect(translateValue('Connection test failed (ConnectError)', 'fa')).toBe('آزمون اتصال ناموفق بود (ConnectError)');
    expect(translateValue('Experiment execution interrupted (CustomError)', 'en')).toBe('Experiment execution interrupted (CustomError)');
  });

  it('round trips React labels, document language and direction with no persistence', async () => {
    const { unmount } = render(<LanguageProvider><LanguageProbe /></LanguageProvider>);
    const user = userEvent.setup();
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    await user.click(screen.getByRole('button', { name: 'Toggle' }));
    expect(screen.getByRole('heading', { name: 'نمای کلی' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('lang', 'fa');
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    await user.click(screen.getByRole('button', { name: 'Toggle' }));
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
    await user.click(screen.getByRole('button', { name: 'Toggle' }));
    unmount();
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
    render(<LanguageProvider><LanguageProbe /></LanguageProvider>);
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('covers every explicit static translation key and preserves interpolation contracts', () => {
    const messages: Record<string, string> = fa;
    const files = ['App.tsx', 'components/CommandMenu.tsx', 'components/DemoPage.tsx', 'components/IntelligenceSurface.tsx', 'components/WorkspaceIntelligence.tsx', 'components/Modal.tsx', 'components/Observatory.tsx', 'components/WelcomeModal.tsx', 'components/WorkspaceAccess.tsx', 'components/WorkspaceShell.tsx'];
    const missing = new Set<string>();
    for (const file of files) {
      const source = readFileSync(`src/${file}`, 'utf8');
      const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && node.expression.getText(ast) === 't' && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
          const key = node.arguments[0].text;
          if (!Object.hasOwn(messages, key)) missing.add(`${file}: ${key}`);
        }
        ts.forEachChild(node, visit);
      }
      visit(ast);
    }
    expect([...missing]).toEqual([]);
    for (const [key, value] of Object.entries(messages)) {
      expect(value.trim().length, key).toBeGreaterThan(0);
      expect([...value.matchAll(/\{\w+\}/g)].map(match => match[0]).sort(), key).toEqual([...key.matchAll(/\{\w+\}/g)].map(match => match[0]).sort());
    }
    for (const { label, description, group } of navigation) for (const key of [label, description, group]) expect(messages[key], key).toBeTruthy();
    for (const { name, description } of intelligenceNavigation) for (const key of [name, description]) expect(messages[key], key).toBeTruthy();
    for (const { title, description } of evidencePrinciples) for (const key of [title, description]) expect(messages[key], key).toBeTruthy();
  });
});
