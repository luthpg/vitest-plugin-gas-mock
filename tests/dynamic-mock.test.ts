import { describe, expect, it, vi } from 'vitest';
import { clearMocks, mockChain } from '../src/runtime/helpers';

describe('Dynamic Mock Behavior', () => {
  it('should support static value override (backward compatibility)', () => {
    mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', 'Static Name');
    expect(SpreadsheetApp.getActiveSpreadsheet().getName()).toBe('Static Name');
  });

  it('should support dynamic value via callback', () => {
    mockChain('SpreadsheetApp.getActiveSpreadsheet.getSheetByName', (name) => {
      return {
        getName: () => `Sheet: ${name}`,
      };
    });

    const sheet1 =
      SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Test1');
    expect(sheet1?.getName()).toBe('Sheet: Test1');

    const sheet2 =
      SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Test2');
    expect(sheet2?.getName()).toBe('Sheet: Test2');
  });

  it('should support callback with side effects', () => {
    let callCount = 0;
    mockChain('DriveApp.getFiles', () => {
      callCount++;
      return {
        hasNext: () => false,
      };
    });

    DriveApp.getFiles();
    DriveApp.getFiles();
    expect(callCount).toBe(2);
  });

  it('should support throwing errors in callback', () => {
    mockChain('SpreadsheetApp.openById', (id: string) => {
      if (id === 'invalid_id') {
        throw new Error('Spreadsheet not found');
      }
      return { getId: () => id };
    });

    expect(() => SpreadsheetApp.openById('invalid_id')).toThrow(
      'Spreadsheet not found',
    );
    expect(SpreadsheetApp.openById('valid_id').getId()).toBe('valid_id');
  });

  it('should pass multiple arguments to callback', () => {
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.toast',
      (msg: string, title?: string) => {
        return `Toast: ${msg} (${title || 'No Title'})`;
      },
    );

    const app = SpreadsheetApp.getActiveSpreadsheet();
    expect(app.toast('Hello', 'Greeting')).toBe('Toast: Hello (Greeting)');
    expect(app.toast('Hi')).toBe('Toast: Hi (No Title)');
  });

  it('should infer types correctly (compile-time check)', () => {
    // NOTE: This test is mainly for checking if the code compiles without type errors.
    // In an ideal setup we would use `tsd` or similar to assert types, but here we
    // rely on the build process to catch type errors.

    // Correct usage
    mockChain(
      'SpreadsheetApp.getActiveSpreadsheet.getName',
      () => 'Dynamic Name',
    );

    // Incorrect usage (commented out to avoid build failure, but serves as documentation)
    // mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', (arg: number) => 'Name'); // Argument type mismatch
    // mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', () => 123); // Return type mismatch
  });

  it('should accept Vitest vi.fn() mocks in mockChain', () => {
    const fn = vi.fn().mockReturnValue({ getResponseCode: () => 200 });
    mockChain('UrlFetchApp.fetch', fn);

    const response = UrlFetchApp.fetch('https://example.com');
    expect(response.getResponseCode()).toBe(200);
    expect(fn).toHaveBeenCalledWith('https://example.com');

    const fetchMock: ReturnType<typeof vi.fn> = vi.fn(() => ({
      getResponseCode: () => 201,
    }));
    mockChain('UrlFetchApp.fetch', fetchMock);

    expect(UrlFetchApp.fetch('https://example.com/v2').getResponseCode()).toBe(
      201,
    );
    expect(fetchMock).toHaveBeenCalledWith('https://example.com/v2');
  });

  it('should support mocking ScriptApp and other standard GAS services', () => {
    mockChain('ScriptApp.getProjectTriggers', () => []);
    expect(ScriptApp.getProjectTriggers()).toEqual([]);

    mockChain('Session.getScriptTimeZone', () => 'Asia/Tokyo');
    expect(Session.getScriptTimeZone()).toBe('Asia/Tokyo');
  });

  it('should support overloaded GAS methods in both partial return objects and direct mockChain', () => {
    try {
      mockChain('GroupsApp.getGroupByEmail', () => ({
        hasUser: (email: string) => email === 'tester@example.com',
      }));

      const group = GroupsApp.getGroupByEmail('devs@example.com');
      expect(group.hasUser('tester@example.com')).toBe(true);
      expect(group.hasUser('other@example.com')).toBe(false);

      clearMocks();

      mockChain(
        'GroupsApp.getGroupByEmail.hasUser',
        (email: string) => email === 'tester@example.com',
      );
      expect(
        GroupsApp.getGroupByEmail('devs@example.com').hasUser(
          'tester@example.com',
        ),
      ).toBe(true);
      expect(
        GroupsApp.getGroupByEmail('devs@example.com').hasUser(
          'other@example.com',
        ),
      ).toBe(false);
    } finally {
      clearMocks();
    }
  });

  it('should pass parent arguments down multi-layer chains with Auto-Proxy Fallback', () => {
    try {
      const getRangeSpy = vi.fn((a1: string) => ({
        getValue: () => `spied:${a1}`,
      }));

      mockChain('SpreadsheetApp.openById', (spreadsheetId) => ({
        getSheetByName: (sheetName) => {
          if (sheetName === 'Missing') {
            return null;
          }
          if (sheetName === 'Spied') {
            return { getRange: getRangeSpy };
          }
          return {
            getRange: (a1: string) => ({
              getValue: () => `${spreadsheetId}:${sheetName}:${a1}`,
            }),
          };
        },
      }));

      // Parent & intermediate arguments propagate cleanly across independent instances
      const ss1 = SpreadsheetApp.openById('ss-1');
      const ss2 = SpreadsheetApp.openById('ss-2');

      expect(ss1.getSheetByName('Missing')).toBeNull();

      const sheet1 = ss1.getSheetByName('Sales');
      const sheet2 = ss2.getSheetByName('Costs');
      expect(sheet1).not.toBeNull();
      expect(sheet2).not.toBeNull();

      const range1 = sheet1?.getRange('A1');
      const range2 = sheet2?.getRange('B2');
      expect(range1?.getValue()).toBe('ss-1:Sales:A1');
      expect(range2?.getValue()).toBe('ss-2:Costs:B2');

      // Unmocked sibling methods at every level automatically fall back to GAS Proxy mocks
      ss1.toast('Opening ss-1');
      expect(ss1.toast).toHaveBeenCalledWith('Opening ss-1');
      expect(ss2.toast).not.toHaveBeenCalled();

      sheet1?.activate();
      expect(sheet1?.activate).toHaveBeenCalledTimes(1);
      expect(sheet1?.getLastRow()).toBe(0);

      range1?.setBackground('#ffffff');
      expect(range1?.setBackground).toHaveBeenCalledWith('#ffffff');

      // Nested vi.fn() preserves spy metadata and still wraps its returned partial object
      const spiedSheet = ss1.getSheetByName('Spied');
      const spiedRange = spiedSheet?.getRange('C3');
      expect(spiedRange?.getValue()).toBe('spied:C3');
      spiedRange?.activate();
      expect(spiedRange?.activate).toHaveBeenCalledTimes(1);
      expect(getRangeSpy).toHaveBeenCalledWith('C3');
      expect(spiedSheet?.getRange).toHaveBeenCalledWith('C3');
      expect(spiedSheet?.getRange).toBe(spiedSheet?.getRange);
    } finally {
      clearMocks();
    }
  });

  it('should support stateful closure mocking with both GAS proxy and fluent this return', () => {
    try {
      // Pattern 1: Closure syncing Sheet.setName / Sheet.getName while returning active sheet proxy
      let currentName = 'initial-name';
      mockChain(
        'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.setName',
        (newName: string) => {
          currentName = newName;
          return SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
        },
      );
      mockChain(
        'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getName',
        () => currentName,
      );

      const activeSheet =
        SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      const chained = activeSheet.setName('updated-name');
      expect(chained.getName()).toBe('updated-name');

      clearMocks();

      // Pattern 2: Stateful fluent partial returning `this` without double-wrapping
      mockChain('SpreadsheetApp.getActiveSpreadsheet.getActiveSheet', () => {
        let name = 'Sheet1';
        return {
          setName(next: string) {
            name = next;
            return this;
          },
          getName: () => name,
        };
      });

      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(sheet.getName()).toBe('Sheet1');
      const updated = sheet.setName('Final');
      expect(updated).toBe(sheet);
      expect(updated.getName()).toBe('Final');
      updated.activate();
      expect(updated.activate).toHaveBeenCalledTimes(1);
    } finally {
      clearMocks();
    }
  });

  it('should wrap arrays of partial objects and static partial objects with fallback', () => {
    try {
      // Static partial object falls back for unmocked methods
      mockChain('UrlFetchApp.fetch', { getResponseCode: () => 200 });
      const res = UrlFetchApp.fetch('https://example.com');
      expect(res.getResponseCode()).toBe(200);
      expect(res.getContentText()).toBe('');
      expect(res.getHeaders()).toEqual({});

      // Ui partial object falls back for Enum properties like ButtonSet
      mockChain('SpreadsheetApp.getUi', { alert: vi.fn() });
      const ui = SpreadsheetApp.getUi();
      expect(ui.ButtonSet.OK_CANCEL).toBeDefined();

      // Array of partial objects wraps each element recursively
      mockChain('SpreadsheetApp.getActiveSpreadsheet.getSheets', () => [
        { getName: () => 'SheetA' },
        { getName: () => 'SheetB' },
      ]);
      const sheets = SpreadsheetApp.getActiveSpreadsheet().getSheets();
      expect(sheets).toHaveLength(2);
      expect(sheets[0].getName()).toBe('SheetA');
      sheets[0].activate();
      expect(sheets[0].activate).toHaveBeenCalledTimes(1);
      expect(sheets[1].getName()).toBe('SheetB');
      expect(sheets[1].getLastRow()).toBe(0);

      // Empty arrays preserve reference identity
      const empty: GoogleAppsScript.Spreadsheet.Sheet[] = [];
      mockChain('SpreadsheetApp.getActiveSpreadsheet.getSheets', () => empty);
      expect(SpreadsheetApp.getActiveSpreadsheet().getSheets()).toBe(empty);
    } finally {
      clearMocks();
    }
  });

  it('should honor child mockChain overrides through parent Auto-Proxy Fallback', () => {
    try {
      mockChain('SpreadsheetApp.openById', (id) => ({
        getId: () => id,
      }));
      mockChain('SpreadsheetApp.openById.getName', 'Child Override Name');

      const ss = SpreadsheetApp.openById('ss-99');
      expect(ss.getId()).toBe('ss-99');
      expect(ss.getName()).toBe('Child Override Name');
    } finally {
      clearMocks();
    }
  });

  it('should not wrap pure Schema DTOs, leak Function props, or break Promise/serialization', async () => {
    try {
      // Pure Schema DTO (no methods): omitted properties must stay undefined
      const schemaPayload = { files: [{ id: 'f-1' }] };
      mockChain('Drive.Files.list', schemaPayload);
      const listRes = Drive?.Files?.list();
      expect(listRes).toBe(schemaPayload);
      expect(listRes?.files).toEqual([{ id: 'f-1' }]);
      expect(listRes?.nextPageToken).toBeUndefined();
      expect(listRes?.incompleteSearch).toBeUndefined();

      // Wrapped partial object must not leak fallback Function props or behave as a thenable
      mockChain('SpreadsheetApp.getActiveSpreadsheet.getActiveSheet', () => ({
        getName: () => 'SafeSheet',
      }));
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(Object.keys(sheet)).toEqual(['getName']);
      expect(
        (sheet as unknown as Record<string, unknown>).mock,
      ).toBeUndefined();
      expect(
        (sheet as unknown as Record<string, unknown>).nonExistent,
      ).toBeUndefined();
      expect(
        (sheet as unknown as Record<string, unknown>).then,
      ).toBeUndefined();
      expect(
        (sheet as unknown as Record<string, unknown>).toJSON,
      ).toBeUndefined();

      const resolved = await Promise.resolve(sheet);
      expect(resolved.getName()).toBe('SafeSheet');
    } finally {
      clearMocks();
    }
  });

  it('should preserve Proxy invariants for frozen partial objects and inherited Object.prototype properties', () => {
    try {
      // Frozen partial object must not throw TypeError on non-configurable, non-writable method reads
      const frozenGetRange = () => ({ getValue: () => 1 });
      const frozenSheet = Object.freeze({
        getRange: frozenGetRange,
      });
      mockChain(
        'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet',
        frozenSheet,
      );

      const sheetFromFrozen =
        SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(sheetFromFrozen.getRange).toBe(frozenGetRange);
      expect(sheetFromFrozen.getRange('A1').getValue()).toBe(1);
      sheetFromFrozen.activate();
      expect(sheetFromFrozen.activate).toHaveBeenCalledTimes(1);

      clearMocks();

      // Freezing after initial cached proxy read must still respect the Proxy invariant
      const mutableSheet: Record<string, unknown> = {
        getRange: () => ({ getValue: () => 2 }),
      };
      mockChain(
        'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet',
        mutableSheet,
      );
      const liveSheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(liveSheet.getRange('A1').getValue()).toBe(2);
      Object.freeze(mutableSheet);
      expect(liveSheet.getRange).toBe(mutableSheet.getRange);

      clearMocks();

      // Self-memoizing getter that redefines itself as non-configurable & non-writable on first read
      const memoizedGetRange = () => ({ getValue: () => 3 });
      const lazySheet: Record<string, unknown> = {};
      Object.defineProperty(lazySheet, 'getRange', {
        configurable: true,
        get() {
          Object.defineProperty(lazySheet, 'getRange', {
            value: memoizedGetRange,
            writable: false,
            configurable: false,
          });
          return memoizedGetRange;
        },
      });
      mockChain(
        'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet',
        lazySheet,
      );
      const sheetFromLazy =
        SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(sheetFromLazy.getRange).toBe(memoizedGetRange);
      expect(sheetFromLazy.getRange('A1').getValue()).toBe(3);
      expect(sheetFromLazy.getRange).toBe(memoizedGetRange);
      sheetFromLazy.activate();
      expect(sheetFromLazy.activate).toHaveBeenCalledTimes(1);

      clearMocks();

      // Inherited Object.prototype members must not be intercepted as GAS members
      mockChain('SpreadsheetApp.getActiveSpreadsheet.getActiveSheet', () => ({
        getName: () => 'Sheet1',
      }));
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      expect(String(sheet)).toBe('[object Object]');
      expect(`${sheet}`).toBe('[object Object]');
      expect(sheet.constructor).toBe(Object);

      // Standard GAS Proxy with properties (e.g., Ui) must also not intercept Object.prototype members
      const ui = SpreadsheetApp.getUi();
      expect(typeof ui.toString()).toBe('string');
      expect(ui.constructor).toBe(Function);
    } finally {
      clearMocks();
    }
  });
});
