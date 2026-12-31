import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createMock } from '../../src/runtime/factory';
import { clearMocks, mockChain } from '../../src/runtime/helpers';

describe('factory integration', () => {
  beforeEach(() => {
    clearMocks();
  });

  test('should create a mock for SpreadsheetApp', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    expect(ssApp).toBeDefined();
  });

  test('should support method chaining', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    const sheet = ssApp.getActiveSpreadsheet().getSheetByName('Sheet1');

    expect(sheet).toBeDefined();
    expect(ssApp.getActiveSpreadsheet).toHaveBeenCalled();
    expect(sheet.activate).toBeDefined();
  });

  test('should support mockChain override', () => {
    mockChain('SpreadsheetApp.getActiveSpreadsheet.getName', 'Mocked SS');
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    expect(ssApp.getActiveSpreadsheet().getName()).toBe('Mocked SS');
  });

  test('should return default values for primitives', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp');
    expect(ssApp.flush()).toBeUndefined(); // returns void

    const ss = (ssApp as any).getActiveSpreadsheet();
    expect(ss.getName()).toBe(''); // returns string (capitalized String in map.json)

    const sheet = (ss as any).getActiveSheet();
    expect(sheet.getLastRow()).toBe(0); // returns Integer
  });

  test('should return Date object for Date return type', () => {
    // TestDate is not in real map, so we use a real one if available or trust createMock logic
    // In real map, many things return Date. Let's find one.
    // e.g., Range.getLastUpdated() if it exists? No.
    // Let's just use the factory directly with a mocked type name if needed,
    // but factory.test.ts uses the real map.
    // Since I've verified it in bug_repro, I'll add a generic test if possible.

    // We can't easily mock loader here without resetModules, so let's check one that returns Date in real map.
    // e.g. "CalendarEvent.getStartTime"
    const event = createMock('CalendarEvent', 'CalendarEvent');
    expect((event as any).getStartTime()).toBeInstanceOf(Date);
  });

  test('should handle Object and any return types', () => {
    const prop = createMock('PropertiesService', 'PropertiesService');
    const scriptProps = (prop as any).getScriptProperties();
    const props = scriptProps.getProperties(); // returns Object
    expect(typeof props).toBe('object');
    expect(props).not.toBeNull();
  });

  test('should handle Enum access', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    // Direction is a nested Enum in GAS.
    // In our map.json it's SpreadsheetApp.Direction
    expect(ssApp.Direction.UP).toBeDefined();
  });

  test('should handle 2D arrays from getValues()', () => {
    const range = createMock('Range', 'Range') as any;
    const values = range.getValues();

    expect(Array.isArray(values)).toBe(true);
    expect(values.length).toBe(1);
    expect(Array.isArray(values[0])).toBe(true);
    expect(values[0].length).toBe(1);
  });

  test('should resolve collided class names using root service namespace (e.g., GroupsApp -> Groups.Group)', () => {
    // Direct createMock call with GroupsApp path must resolve Groups.Group, not Spreadsheet.Group
    const group = createMock('Group', 'GroupsApp.getGroupByEmail') as any;
    expect(group.hasUser('tester@example.com')).toBe(false);
    expect(group.getEmail()).toBe('');

    // SpreadsheetApp path must resolve Spreadsheet.Group
    const ssGroup = createMock(
      'Group',
      'SpreadsheetApp.getActiveSpreadsheet.getActiveSheet.getRowGroup',
    ) as any;
    expect(ssGroup.isCollapsed()).toBe(false);

    // SlidesApp path must resolve Slides.Group
    const slidesGroup = createMock(
      'Group',
      'SlidesApp.getActivePresentation.getSlides',
    ) as any;
    expect(slidesGroup.getTitle()).toBe('');
  });

  test('should resolve Base, Add-on, and Advanced Service FQN collisions accurately', () => {
    // Session -> Base.User (not AdminDirectory.Schema.User or Drive.User)
    const activeUser = createMock('Session', 'Session').getActiveUser();
    expect(activeUser.getEmail()).toBe('');
    expect(activeUser.getUserLoginId()).toBe('');
    expect(activeUser.getPhotoUrl).toBeUndefined();

    // Browser -> Base.Browser (not Dfareporting.Schema.Browser)
    const browser = createMock('Browser', 'Browser') as any;
    expect(browser.msgBox('Hello')).toBe('');
    expect(browser.inputBox('Prompt')).toBe('');

    // AddOnsResponseService.newAction -> AddOns_Response_Service.Action vs CardService.newAction -> Card_Service.Action
    const addOnAction = createMock(
      'AddOnsResponseService',
      'AddOnsResponseService',
    ).newAction();
    expect(typeof addOnAction.addNavigation).toBe('function');
    expect(addOnAction.setFunctionName).toBeUndefined();

    const cardAction = createMock('CardService', 'CardService').newAction();
    expect(typeof cardAction.setFunctionName).toBe('function');
    expect(cardAction.addNavigation).toBeUndefined();

    // Drive (v3) vs Drive_v2 (v2) vs DriveApp (Standard)
    const driveV3 = createMock('Drive', 'Drive') as any;
    expect(typeof driveV3.Files.create).toBe('function');
    expect(driveV3.Files.insert).toBeUndefined();
    const driveV3File = driveV3.Files.get('id');
    expect(driveV3File.createdTime).toBe('');
    expect(driveV3File.addEditor).toBeUndefined();

    const driveV2 = createMock('Drive_v2', 'Drive_v2') as any;
    expect(typeof driveV2.Files.insert).toBe('function');
    expect(driveV2.Files.create).toBeUndefined();
    const driveV2File = driveV2.Files.get('id');
    expect(driveV2File.alternateLink).toBe('');
    expect(driveV2File.addEditor).toBeUndefined();

    const driveAppFile = createMock('DriveApp', 'DriveApp').getFileById('id');
    expect(typeof driveAppFile.addEditor).toBe('function');
    expect(driveAppFile.getName()).toBe('');

    // Slides (Advanced) vs SlidesApp (Standard)
    const slidesPres = createMock('Slides', 'Slides').Presentations.get('p-1');
    expect(slidesPres.presentationId).toBe('');
    expect(slidesPres.appendSlide).toBeUndefined();

    const slidesAppPres = createMock(
      'SlidesApp',
      'SlidesApp',
    ).getActivePresentation();
    expect(typeof slidesAppPres.appendSlide).toBe('function');

    // Calendar (Advanced) vs CalendarApp (Standard)
    const calSchema = createMock('Calendar', 'Calendar').Calendars.get(
      'primary',
    );
    expect(calSchema.id).toBe('');
    expect(calSchema.createEvent).toBeUndefined();

    const calApp = createMock(
      'CalendarApp',
      'CalendarApp',
    ).getDefaultCalendar();
    expect(typeof calApp.createEvent).toBe('function');

    // Standard Service Enum must not be overridden by Advanced Service Schema with same simple name
    const driveApp = createMock('DriveApp', 'DriveApp') as any;
    expect(driveApp.Permission.VIEW).toBeDefined();

    // XmlService Content vs Content Advanced Service, and Tasks.Tasks.list vs Tasks root service
    const xmlContents = createMock('XmlService', 'XmlService')
      .parse('<root/>')
      .getRootElement()
      .getAllContent();
    expect(typeof xmlContents[0].asElement).toBe('function');

    const tasksList = createMock('Tasks', 'Tasks').Tasks.list('tasklist-1');
    expect(tasksList.kind).toBe('');
  });

  test('should cache property proxies (e.g., Sheets.Spreadsheets.Values) for spy assertions', () => {
    const sheets = createMock('Sheets', 'Sheets') as any;
    expect(sheets.Spreadsheets).toBe(sheets.Spreadsheets);
    expect(sheets.Spreadsheets.Values).toBe(sheets.Spreadsheets.Values);

    sheets.Spreadsheets.Values.get('ss-1', 'Sheet1!A1:B2');
    expect(sheets.Spreadsheets.Values.get).toHaveBeenCalledTimes(1);
    expect(sheets.Spreadsheets.Values.get).toHaveBeenCalledWith(
      'ss-1',
      'Sheet1!A1:B2',
    );
  });

  test('should preserve mockChain overrides on property definitions (classDef.p)', () => {
    mockChain('Sheets.Spreadsheets.Values', {
      get: () => ({ range: 'Sheet1!A1', values: [['hello']] }),
    });

    const sheets = createMock('Sheets', 'Sheets') as any;
    expect(sheets.Spreadsheets.Values.get('ss-1', 'Sheet1!A1')).toEqual({
      range: 'Sheet1!A1',
      values: [['hello']],
    });
    // Unmocked methods still fall back via Auto-Proxy Fallback
    expect(typeof sheets.Spreadsheets.Values.update).toBe('function');

    clearMocks();
    // After clearMocks, default cached proxy is restored
    expect(sheets.Spreadsheets.Values.get('ss-1', 'Sheet1!A1')).toBeDefined();
  });

  test('should survive vi.resetAllMocks() without breaking method chains', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    expect(ssApp.getActiveSpreadsheet().getName()).toBe('');
    expect(ssApp.getActiveSpreadsheet).toHaveBeenCalledTimes(1);

    vi.resetAllMocks();

    const sheet = ssApp.getActiveSpreadsheet().getSheetByName('AfterReset');
    expect(sheet).toBeDefined();
    expect(sheet.getName()).toBe('');
    expect(ssApp.getActiveSpreadsheet).toHaveBeenCalledTimes(1);
  });

  test('should honor explicit property/method assignment and delete restoration', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    const customSpy = vi.fn();

    ssApp.flush = customSpy;
    expect(ssApp.flush).toBe(customSpy);
    ssApp.flush();
    expect(customSpy).toHaveBeenCalledTimes(1);

    delete ssApp.flush;
    expect(ssApp.flush).not.toBe(customSpy);
    expect(typeof ssApp.flush).toBe('function');
  });

  test('should cache wrapped proxy for mockChain property overrides until re-registered or cleared', () => {
    const rawOverride = {};
    mockChain('Sheets.Spreadsheets.Values', rawOverride);

    const sheets = createMock('Sheets', 'Sheets') as any;
    const first = sheets.Spreadsheets.Values;
    const second = sheets.Spreadsheets.Values;
    expect(first).toBe(second);

    sheets.Spreadsheets.Values.get('ss-1', 'A1');
    expect(sheets.Spreadsheets.Values.get).toHaveBeenCalledTimes(1);

    // Re-registering even the same object reference must create a fresh wrapper without leaking spy history
    mockChain('Sheets.Spreadsheets.Values', rawOverride);
    const reRegistered = sheets.Spreadsheets.Values;
    expect(reRegistered).not.toBe(first);
    expect(reRegistered.get).not.toHaveBeenCalled();

    clearMocks();
    expect(sheets.Spreadsheets.Values).not.toBe(reRegistered);
  });

  test('should support vi.spyOn on GAS methods and restore cleanly', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;

    // 事前アクセス後の vi.spyOn / mockRestore / 再スパイ
    ssApp.flush();
    const spy = vi.spyOn(ssApp, 'flush');
    ssApp.flush();
    expect(spy).toHaveBeenCalledTimes(2);

    spy.mockRestore();
    const secondSpy = vi.spyOn(ssApp, 'flush');
    ssApp.flush();
    expect(secondSpy).toHaveBeenCalledTimes(1);
    secondSpy.mockRestore();

    // 未アクセス状態での vi.spyOn と mockRestore 後のメソッドチェーン維持
    const chainSpy = vi.spyOn(ssApp, 'getActiveSpreadsheet');
    expect(ssApp.getActiveSpreadsheet().getName()).toBe('');
    expect(chainSpy).toHaveBeenCalledTimes(1);

    chainSpy.mockRestore();
    expect(ssApp.getActiveSpreadsheet().getName()).toBe('');
  });

  test('should support vi.spyOn on explicitly assigned methods and restore the assigned function', () => {
    const ssApp = createMock('SpreadsheetApp', 'SpreadsheetApp') as any;
    let calls = 0;
    const customImpl = () => {
      calls += 1;
      return 'custom';
    };

    ssApp.flush = customImpl;
    const spy = vi.spyOn(ssApp, 'flush');
    expect(ssApp.flush()).toBe('custom');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(calls).toBe(1);

    spy.mockRestore();
    expect(ssApp.flush).toBe(customImpl);
    expect(ssApp.flush()).toBe('custom');
    expect(calls).toBe(2);
  });
});
