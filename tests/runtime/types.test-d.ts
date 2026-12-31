import { describe, expectTypeOf, it, vi } from 'vitest';
import type {
  DeepPartial as PublicDeepPartial,
  GasRegistry as PublicGasRegistry,
} from '../../src/index';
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

    // Newly added Advanced Services (alphabetically after DriveActivity)
    mockChain('Gmail.Users.Messages.list', () => ({
      messages: [{ id: 'msg-1' }],
    }));
    mockChain('Sheets.Spreadsheets.Values.get', () => ({
      range: 'Sheet1!A1:B2',
      values: [['A1', 'B1']],
    }));
    mockChain('Slides.Presentations.get', () => ({
      presentationId: 'pres-1',
    }));
    mockChain('People.People.get', () => ({
      resourceName: 'people/me',
    }));
    mockChain('Tasks.Tasks.list', () => ({
      items: [{ title: 'Release v1' }],
    }));
    mockChain('TagManager.Accounts.list', () => ({
      account: [{ accountId: 'acc-1' }],
    }));
    mockChain('YouTube.Videos.list', () => ({
      items: [{ id: 'vid-1' }],
    }));
    mockChain('YouTubeAnalytics.Reports.query', () => ({
      kind: 'youtubeAnalytics#resultTable',
    }));
    mockChain('YoutubePartner.Assets.get', () => ({
      id: 'asset-1',
    }));
    mockChain('AdminGroupsMigration.Archive.insert', () => ({
      responseCode: 'SUCCESS',
    }));
    mockChain('AdminGroupsSettings.Groups.get', () => ({
      email: 'team@example.com',
    }));
    mockChain('AdminLicenseManager.LicenseAssignments.get', () => ({
      userId: 'user@example.com',
    }));
    mockChain('AdminReports.Activities.list', () => ({
      items: [],
    }));
    mockChain('AdminReseller.Subscriptions.get', () => ({
      subscriptionId: 'sub-1',
    }));

    mockChain(
      'Sheets.Spreadsheets.Values.get',
      // @ts-expect-error range must be string, not number
      () => ({
        range: 123,
      }),
    );
  });

  it('should resolve Add-on services, global enums, and deprecated legacy globals in GasRegistry', () => {
    mockChain('AddOnsResponseService.newAction', () => ({
      addNavigation: () => ({}),
    }));
    mockChain('ConferenceDataService.newConferenceDataBuilder', () => ({
      setConferenceId: () => ({}),
    }));

    expectTypeOf<
      Get<GasRegistry, 'Charset.UTF_8'>
    >().toEqualTypeOf<GoogleAppsScript.Utilities.Charset.UTF_8>();
    expectTypeOf<
      Get<GasRegistry, 'DigestAlgorithm.SHA_256'>
    >().toEqualTypeOf<GoogleAppsScript.Utilities.DigestAlgorithm.SHA_256>();
    expectTypeOf<
      Get<GasRegistry, 'MacAlgorithm.HMAC_SHA_256'>
    >().toEqualTypeOf<GoogleAppsScript.Utilities.MacAlgorithm.HMAC_SHA_256>();
    expectTypeOf<
      Get<GasRegistry, 'RsaAlgorithm.RSA_SHA_256'>
    >().toEqualTypeOf<GoogleAppsScript.Utilities.RsaAlgorithm.RSA_SHA_256>();

    mockChain('ScriptProperties.getProperty', (key) => {
      expectTypeOf(key).toEqualTypeOf<string>();
      return key === 'token' ? 'secret' : null;
    });
    mockChain('UserProperties.getKeys', () => ['pref']);

    mockChain(
      'AddOnsResponseService.newAction',
      // @ts-expect-error addNavigation must be a function, not a number
      () => ({
        addNavigation: 42,
      }),
    );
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

    // Multi-layer nested DeepPartial callbacks preserve argument inference and child overloads
    mockChain('SpreadsheetApp.openById', (spreadsheetId) => {
      expectTypeOf(spreadsheetId).toEqualTypeOf<string>();
      return {
        getSheetByName: (sheetName) => {
          expectTypeOf(sheetName).toEqualTypeOf<string>();
          if (sheetName === 'Missing') {
            return null;
          }
          return {
            getRange: (a1: string) => ({
              getValue: () => `${spreadsheetId}:${sheetName}:${a1}`,
            }),
          };
        },
      };
    });

    // Invalid paths must still fail type checking
    // @ts-expect-error non-existent method path resolves to never
    mockChain('SpreadsheetApp.nonExistentMethod', 'anything');
  });

  it('should preserve optionality across arity gaps and enforce exact 10-arg finite bounds', () => {
    // Arity gap [0, 2] (e.g., GmailApp.getInboxThreads(): GmailThread[] / (start, max): GmailThread[])
    mockChain('GmailApp.getInboxThreads', (start, max) => {
      expectTypeOf(start).toEqualTypeOf<number | undefined>();
      expectTypeOf(max).toEqualTypeOf<number | undefined>();
      return [];
    });
    mockChain('GmailApp.getInboxThreads', () => []);
    mockChain('GmailApp.getInboxThreads', (start: number, max: number) =>
      start < max ? [] : [],
    );

    type GmailGetInboxThreads = NonNullable<
      DeepPartial<GoogleAppsScript.Gmail.GmailApp>['getInboxThreads']
    >;
    expectTypeOf<Parameters<GmailGetInboxThreads>>().toEqualTypeOf<
      [number?, number?]
    >();
    const invokeZeroArg = (g: DeepPartial<GoogleAppsScript.Gmail.GmailApp>) =>
      g.getInboxThreads?.();
    void invokeZeroArg;

    // Arity gap [1, 3] and rest-parameter optionality
    interface ArityGapAndRest {
      gap(id: string): void;
      gap(id: string, opt1: string, opt2: number): void;
      optRest(): void;
      optRest(format: string, ...values: number[]): void;
    }
    const gapOk: DeepPartial<ArityGapAndRest> = {
      gap: (id, opt1, opt2) => {
        expectTypeOf(id).toEqualTypeOf<string>();
        expectTypeOf(opt1).toEqualTypeOf<string | undefined>();
        expectTypeOf(opt2).toEqualTypeOf<number | undefined>();
      },
      optRest: (format, ...values) => {
        expectTypeOf(format).toEqualTypeOf<string | undefined>();
        expectTypeOf(values).toEqualTypeOf<number[]>();
      },
    };
    void gapOk;

    // Exact 10-argument overloaded function must not fall back to unknown[] and accept an 11th required arg
    interface TenArgsOverloaded {
      fn(
        a1: string,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
      ): void;
      fn(
        a1: number,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
      ): void;
    }

    const tenArgsOk: DeepPartial<TenArgsOverloaded> = {
      fn: (
        _a1: string,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
      ) => {},
    };
    const tenArgsTooMany: DeepPartial<TenArgsOverloaded> = {
      // @ts-expect-error 10-argument overloaded function must reject an 11th required parameter
      fn: (
        _a1: string,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _extra11: Date,
      ) => {},
    };
    void [tenArgsOk, tenArgsTooMany];

    // 11-argument overloaded function must preserve exact 11th parameter type and arity
    interface ElevenArgsOverloaded {
      fn(
        a1: string,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
        a11: number,
      ): void;
      fn(
        a1: number,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
        a11: number,
      ): void;
    }

    mockChain<'custom11', ElevenArgsOverloaded['fn']>(
      'custom11',
      (
        _a1: string,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _a11: number,
      ) => {},
    );
    mockChain<'custom11', ElevenArgsOverloaded['fn']>(
      'custom11',
      // @ts-expect-error 11th parameter must be number, not Date
      (
        _a1: string,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _a11: Date,
      ) => {},
    );
    mockChain<'custom11', ElevenArgsOverloaded['fn']>(
      'custom11',
      // @ts-expect-error 11-argument overloaded function must reject a 12th required parameter
      (
        _a1: string,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _a11: number,
        _a12: boolean,
      ) => {},
    );

    // Leading-rest tuple overloads must terminate cleanly while preserving element types
    interface LeadingRestOverloaded {
      fn(...args: [...string[], number]): void;
      fn(flag: boolean): void;
    }
    type LeadingRestFn = NonNullable<DeepPartial<LeadingRestOverloaded>['fn']>;
    expectTypeOf<Parameters<LeadingRestFn>>().toEqualTypeOf<
      (string | number | boolean)[]
    >();
    const leadingRestOk: DeepPartial<LeadingRestOverloaded> = {
      fn: (..._args: (string | number | boolean)[]) => {},
    };
    const leadingRestExact: DeepPartial<LeadingRestOverloaded> = {
      fn: (..._args: [...string[], number]) => {},
    };
    const leadingRestFlag: DeepPartial<LeadingRestOverloaded> = {
      fn: (_flag: boolean) => {},
    };
    const leadingRestContextual: DeepPartial<LeadingRestOverloaded> = {
      fn: (first) => {
        expectTypeOf(first).toEqualTypeOf<string | number | boolean>();
      },
    };
    const leadingRestInvalid: DeepPartial<LeadingRestOverloaded> = {
      // @ts-expect-error Date is not in the merged leading-rest element union
      fn: (_a: Date) => {},
    };
    void [
      leadingRestOk,
      leadingRestExact,
      leadingRestFlag,
      leadingRestContextual,
      leadingRestInvalid,
    ];

    // Fixed 10 arguments followed by a leading-rest tuple vs boolean
    interface TenFixedPlusLeadingRestOverloaded {
      fn(
        a1: number,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
        ...rest: [...string[], number]
      ): void;
      fn(
        a1: number,
        a2: number,
        a3: number,
        a4: number,
        a5: number,
        a6: number,
        a7: number,
        a8: number,
        a9: number,
        a10: number,
        flag: boolean,
      ): void;
    }
    const tenFixedLeadingRestOk: DeepPartial<TenFixedPlusLeadingRestOverloaded> =
      {
        fn: (
          _a1: number,
          _a2: number,
          _a3: number,
          _a4: number,
          _a5: number,
          _a6: number,
          _a7: number,
          _a8: number,
          _a9: number,
          _a10: number,
          ..._rest: [...string[], number]
        ) => {},
      };
    const tenFixedBooleanOk: DeepPartial<TenFixedPlusLeadingRestOverloaded> = {
      fn: (
        _a1: number,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _flag: boolean,
      ) => {},
    };
    const tenFixedBadRestArg: DeepPartial<TenFixedPlusLeadingRestOverloaded> = {
      // @ts-expect-error Date is not accepted after the 10 fixed number args
      fn: (
        _a1: number,
        _a2: number,
        _a3: number,
        _a4: number,
        _a5: number,
        _a6: number,
        _a7: number,
        _a8: number,
        _a9: number,
        _a10: number,
        _bad: Date,
      ) => {},
    };
    const tenFixedBadFixedArg: DeepPartial<TenFixedPlusLeadingRestOverloaded> =
      {
        // @ts-expect-error 1st fixed parameter must remain number, not string
        fn: (
          _a1: string,
          _a2: number,
          _a3: number,
          _a4: number,
          _a5: number,
          _a6: number,
          _a7: number,
          _a8: number,
          _a9: number,
          _a10: number,
          _flag: boolean,
        ) => {},
      };
    void [
      tenFixedLeadingRestOk,
      tenFixedBooleanOk,
      tenFixedBadRestArg,
      tenFixedBadFixedArg,
    ];

    // Optional leading parameters must stay distinct from leading-rest tuples
    interface OptionalLeadingOverloaded {
      fn(a?: string, b?: number): void;
      fn(a: boolean): void;
      optRest(a?: string, ...rest: number[]): void;
      optRest(a: boolean): void;
    }
    type OptLeadingFn = NonNullable<
      DeepPartial<OptionalLeadingOverloaded>['fn']
    >;
    type OptLeadingRestFn = NonNullable<
      DeepPartial<OptionalLeadingOverloaded>['optRest']
    >;
    expectTypeOf<Parameters<OptLeadingFn>>().toEqualTypeOf<
      [(string | boolean)?, number?]
    >();
    expectTypeOf<Parameters<OptLeadingRestFn>>().toEqualTypeOf<
      [(string | boolean)?, ...number[]]
    >();
    const optLeadingInvalidType: DeepPartial<OptionalLeadingOverloaded> = {
      // @ts-expect-error Date is not accepted as the first optional parameter
      fn: (_a: Date) => {},
    };
    const optLeadingTooMany: DeepPartial<OptionalLeadingOverloaded> = {
      // @ts-expect-error OptionalLeadingOverloaded.fn accepts at most 2 parameters
      fn: (_a: string, _b: number, _extra: boolean) => {},
    };
    void [optLeadingInvalidType, optLeadingTooMany];
  });
});

describe('Public entrypoint type exports', () => {
  it('re-exports DeepPartial and GasRegistry from src/index.ts', () => {
    expectTypeOf<PublicGasRegistry>().toEqualTypeOf<GasRegistry>();
    expectTypeOf<
      PublicDeepPartial<{ id: string; nested: { count: number } }>
    >().toEqualTypeOf<DeepPartial<{ id: string; nested: { count: number } }>>();
  });

  it('rejects invalid types for non-function mockChain targets', () => {
    mockChain('Sheets.Spreadsheets.Values', {
      get: () => ({ range: 'Sheet1!A1', values: [['ok']] }),
    });

    // @ts-expect-error non-function property target must reject incompatible primitive
    mockChain('Sheets.Spreadsheets.Values', 123);

    // @ts-expect-error non-function enum member target must reject incompatible type
    mockChain('SpreadsheetApp.BorderStyle.SOLID', 'not-a-border-style');
  });
});
