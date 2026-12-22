import { describe, expectTypeOf, it, vi } from 'vitest';
import { mockChain } from '../../src/runtime/helpers';
import type { DeepPartial, GasRegistry, Get } from '../../src/runtime/types';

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

  it('should infer overloaded methods inside DeepPartial return objects (e.g., Group.hasUser)', () => {
    // Reported reproduction: first overload (email: string)
    mockChain('GroupsApp.getGroupByEmail', () => ({
      hasUser: (email: string) => email === 'tester@example.com',
    }));

    // Static partial object form
    mockChain('GroupsApp.getGroupByEmail', {
      hasUser: (email: string) => email === 'tester@example.com',
    });

    // Last overload (user: Base.User)
    mockChain('GroupsApp.getGroupByEmail', () => ({
      hasUser: (user: GoogleAppsScript.Base.User) =>
        user.getEmail() === 'tester@example.com',
    }));

    // Existing union-parameter workaround stays compatible
    mockChain('GroupsApp.getGroupByEmail', () => ({
      hasUser: (user: string | GoogleAppsScript.Base.User) =>
        typeof user === 'string'
          ? user === 'tester@example.com'
          : user.getEmail() === 'tester@example.com',
    }));

    // Zero-arg and contextually typed callbacks
    mockChain('GroupsApp.getGroupByEmail', () => ({
      hasUser: () => true,
    }));
    mockChain('GroupsApp.getGroupByEmail', () => ({
      hasUser: (user) => {
        expectTypeOf(user).toEqualTypeOf<string | GoogleAppsScript.Base.User>();
        return typeof user === 'string'
          ? user === 'tester@example.com'
          : user.getEmail() === 'tester@example.com';
      },
    }));

    // Negative cases: invalid parameter type, return type, and extra required argument
    mockChain(
      'GroupsApp.getGroupByEmail',
      // @ts-expect-error number is not accepted by any overload of Group.hasUser
      () => ({ hasUser: (id: number) => id > 0 }),
    );
    mockChain(
      'GroupsApp.getGroupByEmail',
      // @ts-expect-error Group.hasUser must return boolean, not string
      () => ({ hasUser: (_email: string) => 'yes' }),
    );
    mockChain(
      'GroupsApp.getGroupByEmail',
      // @ts-expect-error Group.hasUser accepts at most 1 argument
      () => ({
        hasUser: (email: string, extra: number) => email.length > extra,
      }),
    );
  });

  it('should infer direct overloaded targets in mockChain', () => {
    mockChain(
      'GroupsApp.getGroupByEmail.hasUser',
      (email: string) => email === 'tester@example.com',
    );
    mockChain(
      'GroupsApp.getGroupByEmail.hasUser',
      (user: GoogleAppsScript.Base.User) =>
        user.getEmail() === 'tester@example.com',
    );
    mockChain('GroupsApp.getGroupByEmail.hasUser', (user) => {
      expectTypeOf(user).toEqualTypeOf<string | GoogleAppsScript.Base.User>();
      return Boolean(user);
    });
    mockChain('GroupsApp.getGroupByEmail.hasUser', true);

    mockChain(
      'GroupsApp.getGroupByEmail.hasUser',
      // @ts-expect-error number is not accepted by any overload of Group.hasUser
      (id: number) => id > 0,
    );
    mockChain(
      'GroupsApp.getGroupByEmail.hasUser',
      // @ts-expect-error Group.hasUser must return boolean, not string
      (email: string) => email,
    );
    mockChain(
      'GroupsApp.getGroupByEmail.hasUser',
      // @ts-expect-error static return value must be boolean
      'yes',
    );
  });

  it('should support multi-arity, 8-overload, and rest-parameter GAS methods', () => {
    // Sheet.getRange (4 overloads with varying arities)
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRange',
      (row: number, col: number) => ({ getValue: () => `${row},${col}` }),
    );
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRange',
      (row: number, col: number, numRows: number, numCols: number) => ({
        getValues: () => [[`${row},${col},${numRows},${numCols}`]],
      }),
    );
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRange',
      (a1: string) => ({ getValue: () => a1 }),
    );
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRange',
      (a1OrRow, col) => {
        expectTypeOf(a1OrRow).toEqualTypeOf<string | number>();
        expectTypeOf(col).toEqualTypeOf<number | undefined>();
        return { getValue: () => `${a1OrRow}:${col}` };
      },
    );
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRange',
      // @ts-expect-error boolean is not accepted as the first argument of Sheet.getRange
      (bad: boolean) => ({ getValue: () => bad }),
    );

    // Spreadsheet.insertSheet (8 overloads: max overload count in @types/google-apps-script)
    mockChain('SpreadsheetApp.getActiveSpreadsheet.insertSheet', () => ({
      getName: () => 'Sheet1',
    }));
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.insertSheet',
      (sheetName: string) => ({ getName: () => sheetName }),
    );
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.insertSheet',
      (
        sheetIndex: number,
        options: { template?: GoogleAppsScript.Spreadsheet.Sheet | undefined },
      ) => ({ getIndex: () => sheetIndex, isSheetHidden: () => !options }),
    );

    // Logger.log (overloaded with rest parameter ...values: any[])
    mockChain('Logger.log', (format: string, ...values: unknown[]) => {
      void [format, values];
      return {};
    });
    mockChain('Logger.log', (data) => {
      void data;
      return {};
    });
  });

  it('should resolve overloaded methods with differing return types in Get and mockChain', () => {
    expectTypeOf<Get<GasRegistry, 'Drive_v2.Files.get.id'>>().toEqualTypeOf<
      string | undefined
    >();

    mockChain('Drive_v2.Files.get', () => ({ id: 'file-1', title: 'Doc' }));
    mockChain('Drive_v2.Files.get', () => 'raw-media-content');
    mockChain('Drive_v2.Files.get', { id: 'file-1' });
    mockChain('Drive_v2.Files.get', 'raw-media-content');

    mockChain('XmlService.parse.removeContent', () => []);
    mockChain(
      'XmlService.parse.removeContent',
      (content: GoogleAppsScript.XML_Service.Content) => Boolean(content),
    );
    mockChain('XmlService.parse.removeContent', (index: number) =>
      index >= 0 ? null : null,
    );
  });

  it('should preserve contextual typing, single-signature contravariance, and invalid-path rejection', () => {
    // Contextual typing on overloaded UrlFetchApp.fetch & Spreadsheet.toast (must not emit TS7006)
    mockChain('UrlFetchApp.fetch', (url) => {
      expectTypeOf(url).toEqualTypeOf<string>();
      return { getResponseCode: () => (url.includes('ok') ? 200 : 404) };
    });
    mockChain('UrlFetchApp.fetch', (url, params) => {
      expectTypeOf(url).toEqualTypeOf<string>();
      expectTypeOf(params).toEqualTypeOf<
        GoogleAppsScript.URL_Fetch.URLFetchRequestOptions | undefined
      >();
      return { getResponseCode: () => 200 };
    });
    mockChain('SpreadsheetApp.getActiveSpreadsheet.toast', (msg, title) => {
      expectTypeOf(msg).toEqualTypeOf<string>();
      expectTypeOf(title).toEqualTypeOf<string | undefined>();
    });

    // Single-signature function must remain strictly contravariant (not bivariant)
    interface SingleUnionParam {
      accept(value: string | number): boolean;
    }
    const validSingle: DeepPartial<SingleUnionParam> = {
      accept: (value: string | number) => Boolean(value),
    };
    const invalidSingle: DeepPartial<SingleUnionParam> = {
      // @ts-expect-error single-signature function must not allow narrowing string | number to string
      accept: (value: string) => value.length > 0,
    };
    void [validSingle, invalidSingle];

    // Invalid paths must still fail type checking
    // @ts-expect-error non-existent method path resolves to never
    mockChain('SpreadsheetApp.nonExistentMethod', 'anything');
  });
});
