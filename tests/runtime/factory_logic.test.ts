import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('factory logic (mocked)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should handle capitalized primitives from MapEntry', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        MockClass: {
          k: 'c',
          m: { getVal: { rt: 'Number' } },
        },
      },
    }));
    const { createMock } = await import('../../src/runtime/factory');
    const mock = createMock('MockClass');
    expect(mock.getVal()).toBe(0);
  });

  it('should handle Integer and Byte return types', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        MockClass: {
          k: 'c',
          m: {
            getInt: { rt: 'Integer' },
            getByte: { rt: 'Byte' },
          },
        },
      },
    }));
    const { createMock } = await import('../../src/runtime/factory');
    const mock = (await createMock('MockClass')) as any;
    expect(mock.getInt()).toBe(0);
    expect(mock.getByte()).toBe(0);
  });

  it('should handle nested property access using className prefix (Enum pattern)', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        MockClass: { k: 'c', m: {} },
        'MockClass.Color': {
          k: 'e',
          v: { RED: '#FF0000' },
        },
      },
    }));
    const { createMock } = await import('../../src/runtime/factory');
    const mock = createMock('MockClass');
    expect((mock as any).Color.RED).toBe('#FF0000');
  });

  it('should handle isIterable flag and return an array of mocks', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        MockClass: {
          k: 'c',
          m: {
            getItems: {
              rt: 'MockItem',
              ic: 1,
              ii: 1,
            },
          },
        },
        MockItem: {
          k: 'c',
          m: { getName: { rt: 'String' } },
        },
      },
    }));
    const { createMock } = await import('../../src/runtime/factory');
    const mock = createMock('MockClass');
    const items = (mock as any).getItems();
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBe(1);
    expect(items[0].getName()).toBe('');
  });

  it('should return Date object for Date return type', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        TestDate: {
          k: 'c',
          m: {
            getNow: { rt: 'Date' },
          },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');
    const testObj = createMock('TestDate') as any;
    const result = testObj.getNow();
    expect(result).toBeInstanceOf(Date);
  });

  it('should handle Object return type as empty object', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        TestObj: {
          k: 'c',
          m: {
            getAny: { rt: 'Object' },
            getLiteral: {
              rt: '{ [key: string]: string }',
            },
          },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');
    const testObj = createMock('TestObj') as any;
    expect(typeof testObj.getAny()).toBe('object');
    expect(testObj.getAny()).not.toBeNull();
    expect(typeof testObj.getLiteral()).toBe('object');
    expect(testObj.getLiteral()).not.toBeNull();
  });

  it('should handle 2D arrays from getValues()', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        Range: {
          k: 'c',
          m: {
            getValues: {
              rt: 'Object',
              d: 2,
            },
          },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');
    const range = createMock('Range') as any;
    const values = range.getValues();

    expect(Array.isArray(values)).toBe(true);
    expect(values.length).toBe(1);
    expect(Array.isArray(values[0])).toBe(true);
    expect(values[0].length).toBe(1);
    expect(typeof values[0][0]).toBe('object');
  });

  it('should resolve colliding FQN classes by service namespace and fall back to Spreadsheet', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        'Spreadsheet.Group': {
          k: 'c',
          m: { isCollapsed: { rt: 'boolean' } },
        },
        'Groups.Group': {
          k: 'c',
          m: { hasUser: { rt: 'boolean' } },
        },
        'Forms.Item': {
          k: 'c',
          m: { getTitle: { rt: 'string' } },
        },
        'Drive.Schema.File': {
          k: 'c',
          m: { getId: { rt: 'string' } },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');

    const groupMock = createMock('Group', 'GroupsApp.getGroupByEmail') as any;
    expect(groupMock.hasUser('a@example.com')).toBe(false);
    expect(groupMock.isCollapsed).toBeUndefined();

    const formItemMock = createMock('Item', 'FormApp.openById.getItems') as any;
    expect(formItemMock.getTitle()).toBe('');

    const driveFileMock = createMock('File', 'Drive.Files.get') as any;
    expect(driveFileMock.getId()).toBe('');

    const fallbackGroupMock = createMock(
      'Group',
      'UnknownPath.getGroup',
    ) as any;
    expect(fallbackGroupMock.isCollapsed()).toBe(false);
  });

  it('should prefer nested Schema/Collection FQN for colliding Advanced Services while keeping direct FQN for Standard Services', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        'Drive.File': {
          k: 'c',
          m: { addEditor: { rt: 'void' } },
        },
        'Drive.Schema.File': {
          k: 'c',
          p: { alternateLink: { t: 'string' } },
        },
        'Drive_v3.Drive.V3.Schema.File': {
          k: 'c',
          p: { createdTime: { t: 'string' } },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');

    const driveAppFile = createMock('File', 'DriveApp.getFileById') as any;
    expect(typeof driveAppFile.addEditor).toBe('function');
    expect(driveAppFile.alternateLink).toBeUndefined();

    const driveV2File = createMock('File', 'Drive_v2.Files.get') as any;
    expect(driveV2File.alternateLink).toBe('');
    expect(driveV2File.addEditor).toBeUndefined();

    const driveV3File = createMock('File', 'Drive.Files.get') as any;
    expect(driveV3File.createdTime).toBe('');
    expect(driveV3File.alternateLink).toBeUndefined();
  });

  it('should mock GAS methods that collide with Function.prototype properties', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        CollidingService: {
          k: 'c',
          m: {
            apply: { rt: 'string' },
            call: { rt: 'string' },
            bind: { rt: 'string' },
            name: { rt: 'string' },
            length: { rt: 'number' },
            toString: { rt: 'string' },
          },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');
    const { clearMocks, mockChain } = await import('../../src/runtime/helpers');
    clearMocks();

    const svc = createMock('CollidingService', 'CollidingService') as any;

    expect(svc.apply('arg')).toBe('');
    expect(svc.apply).toHaveBeenCalledWith('arg');

    expect(svc.call('x')).toBe('');
    expect(svc.call).toHaveBeenCalledWith('x');

    expect(svc.bind('y')).toBe('');
    expect(svc.bind).toHaveBeenCalledWith('y');

    expect(svc.name()).toBe('');
    expect(svc.name).toHaveBeenCalledTimes(1);

    expect(svc.length()).toBe(0);
    expect(svc.length).toHaveBeenCalledTimes(1);

    mockChain('CollidingService.toString' as any, 'custom-string');
    expect(svc.toString()).toBe('custom-string');
    expect(svc.toString).toHaveBeenCalledTimes(1);
    clearMocks();
  });

  it('should cache nestedClassName proxies and support property-level mockChain overrides', async () => {
    vi.doMock('../../src/runtime/loader', () => ({
      __esModule: true,
      classMap: {
        ParentService: {
          k: 'c',
          p: {
            SubProp: { t: 'SubClass' },
            Title: { t: 'string' },
          },
        },
        SubClass: {
          k: 'c',
          m: { run: { rt: 'string' } },
        },
        'ParentService.Nested': {
          k: 'c',
          m: { ping: { rt: 'string' } },
        },
      },
    }));

    const { createMock } = await import('../../src/runtime/factory');
    const { clearMocks, mockChain } = await import('../../src/runtime/helpers');
    clearMocks();

    const parent = createMock('ParentService', 'ParentService') as any;

    // Nested class proxy must be cached for spy tracking
    expect(parent.Nested).toBe(parent.Nested);
    parent.Nested.ping();
    expect(parent.Nested.ping).toHaveBeenCalledTimes(1);

    // Property proxy must be cached for spy tracking
    expect(parent.SubProp).toBe(parent.SubProp);
    parent.SubProp.run();
    expect(parent.SubProp.run).toHaveBeenCalledTimes(1);

    // Property-level mockChain override on primitive and class properties
    mockChain('ParentService.Title' as any, 'Overridden Title');
    expect(parent.Title).toBe('Overridden Title');

    mockChain('ParentService.SubProp' as any, { run: () => 'custom-run' });
    expect(parent.SubProp.run()).toBe('custom-run');

    // Overridden nestedClassName must also return a stable wrapped proxy for spy tracking
    const nestedOverride = {};
    mockChain('ParentService.Nested' as any, nestedOverride);
    const firstNested = parent.Nested;
    expect(parent.Nested).toBe(firstNested);
    parent.Nested.ping();
    expect(parent.Nested.ping).toHaveBeenCalledTimes(1);

    mockChain('ParentService.Nested' as any, nestedOverride);
    expect(parent.Nested).not.toBe(firstNested);
    expect(parent.Nested.ping).not.toHaveBeenCalled();

    clearMocks();
    expect(parent.Title).toBe('');
  });
});
