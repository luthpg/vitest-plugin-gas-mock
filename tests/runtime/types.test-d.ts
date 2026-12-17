import { describe, expectTypeOf, it, vi } from 'vitest';
import { mockChain } from '../../src/runtime/helpers';
import type { DeepPartial, Get } from '../../src/runtime/types';

describe('Get type utility', () => {
  interface TestRegistry {
    Simple: {
      value: number;
    };
    Nested: {
      Deep: {
        value: string;
      };
    };
    Function: {
      method: () => boolean;
    };
    ChainedFunction: {
      method: () => {
        next: () => string;
      };
    };
    WithArgs: {
      method: (id: number) => string;
    };
    VoidFunction: {
      method: () => void;
    };
  }

  it('should resolve simple property', () => {
    expectTypeOf<Get<TestRegistry, 'Simple.value'>>().toEqualTypeOf<number>();
  });

  it('should resolve nested property', () => {
    expectTypeOf<
      Get<TestRegistry, 'Nested.Deep.value'>
    >().toEqualTypeOf<string>();
  });

  it('should unwrap function return type', () => {
    expectTypeOf<Get<TestRegistry, 'Function.method'>>().toEqualTypeOf<
      () => boolean
    >();
  });

  it('should unwrap chained function return type', () => {
    expectTypeOf<
      Get<TestRegistry, 'ChainedFunction.method.next'>
    >().toEqualTypeOf<() => string>();
  });

  it('should handle functions with arguments', () => {
    expectTypeOf<Get<TestRegistry, 'WithArgs.method'>>().toEqualTypeOf<
      (id: number) => string
    >();
  });

  it('should handle void return type', () => {
    expectTypeOf<Get<TestRegistry, 'VoidFunction.method'>>().toEqualTypeOf<
      () => void
    >();
  });

  it('should return never for invalid path', () => {
    expectTypeOf<Get<TestRegistry, 'Invalid.Path'>>().toEqualTypeOf<never>();
    expectTypeOf<Get<TestRegistry, 'Simple.invalid'>>().toEqualTypeOf<never>();
  });
});

describe('DeepPartial', () => {
  it('should handle primitives', () => {
    expectTypeOf<DeepPartial<string>>().toEqualTypeOf<string>();
    expectTypeOf<DeepPartial<number>>().toEqualTypeOf<number>();
    expectTypeOf<DeepPartial<boolean>>().toEqualTypeOf<boolean>();
    expectTypeOf<DeepPartial<undefined>>().toEqualTypeOf<undefined>();
    expectTypeOf<DeepPartial<null>>().toEqualTypeOf<null>();
  });

  it('should handle objects', () => {
    expectTypeOf<DeepPartial<{ a: string; b: number }>>().toEqualTypeOf<{
      a?: string;
      b?: number;
    }>();
  });

  it('should handle nested objects', () => {
    expectTypeOf<DeepPartial<{ a: { c: string } }>>().toEqualTypeOf<{
      a?: { c?: string };
    }>();
  });

  it('should preserve function signatures and apply DeepPartial to return types', () => {
    expectTypeOf<
      DeepPartial<(x: number) => { a: string; b: number }>
    >().toEqualTypeOf<(x: number) => { a?: string; b?: number }>();

    expectTypeOf<
      DeepPartial<GoogleAppsScript.URL_Fetch.HTTPResponse>['getResponseCode']
    >().toEqualTypeOf<(() => number) | undefined>();
  });

  it('should handle arrays', () => {
    expectTypeOf<DeepPartial<string[]>>().toEqualTypeOf<string[]>();
    expectTypeOf<DeepPartial<{ a: string }[]>>().toEqualTypeOf<
      { a?: string }[]
    >();
    expectTypeOf<DeepPartial<readonly { a: string }[]>>().toEqualTypeOf<
      readonly { a?: string }[]
    >();
  });

  it('should preserve Date objects', () => {
    expectTypeOf<DeepPartial<Date>>().toEqualTypeOf<Date>();
    expectTypeOf<DeepPartial<{ createdAt: Date }>>().toEqualTypeOf<{
      createdAt?: Date;
    }>();
  });
});

describe('mockChain type inference', () => {
  it('should infer callback return type correctly', () => {
    type ActualValueParam = Parameters<
      typeof mockChain<'SpreadsheetApp.getActiveSpreadsheet.getName'>
    >[1];

    type Callback = Extract<ActualValueParam, (...args: any[]) => any>;
    type Return = ReturnType<Callback>;

    expectTypeOf<Return>().toEqualTypeOf<string>();
  });

  it('should accept Vitest 5 ReturnType<typeof vi.fn> and vi.fn() mocks', () => {
    const fetchMock: ReturnType<typeof vi.fn> = vi.fn();
    mockChain('UrlFetchApp.fetch', fetchMock);

    const fn = vi.fn().mockReturnValue({ getResponseCode: () => 200 });
    mockChain('UrlFetchApp.fetch', fn);
  });

  it('should type-check methods on DeepPartial return objects', () => {
    mockChain('UrlFetchApp.fetch', { getResponseCode: () => 200 });

    mockChain('UrlFetchApp.fetch', {
      // @ts-expect-error getResponseCode must return number, not string
      getResponseCode: () => '200',
    });
  });

  it('should infer standard GAS services from GasRegistry without explicit second type argument', () => {
    mockChain('ScriptApp.getProjectTriggers', () => []);
    mockChain('MailApp.getRemainingDailyQuota', () => 100);
    mockChain('Session.getScriptTimeZone', () => 'Asia/Tokyo');
    mockChain('Logger.getLog', () => 'log output');
    mockChain('HtmlService.createHtmlOutput', () => ({
      getContent: () => '<p>Hello</p>',
    }));
    mockChain('ContentService.createTextOutput', () => ({
      getContent: () => 'Hello',
    }));
  });

  it('should resolve Advanced Services with undefined in GasRegistry', () => {
    mockChain('Drive.Files.list', { files: [] });
    mockChain('Drive.Files.list', () => ({ files: [{ id: 'file-1' }] }));
  });

  it('should accept readonly arrays in mockChain', () => {
    const rows: readonly string[] = ['x'];
    mockChain<'custom', () => readonly string[]>('custom', rows);
  });
});
