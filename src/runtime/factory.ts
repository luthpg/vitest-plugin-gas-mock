import { vi } from 'vitest';
import { getOverride } from './helpers';
import { classMap, type MapEntry } from './loader';

type MethodDef = NonNullable<MapEntry['m']>[string];

const PRIMITIVE_RETURN_TYPES = new Set([
  'number',
  'integer',
  'byte',
  'string',
  'boolean',
  'void',
  'date',
  'object',
  'any',
]);

const wrappedPartials = new WeakSet<object>();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasOwn(obj: object | undefined, key: PropertyKey): boolean {
  return (
    obj !== undefined && Object.getOwnPropertyDescriptor(obj, key) !== undefined
  );
}

function isPrimitiveOrLiteralType(type: string): boolean {
  const normalized = type.toLowerCase();
  return PRIMITIVE_RETURN_TYPES.has(normalized) || normalized.startsWith('{');
}

function hasMethods(classDef: MapEntry | undefined): classDef is MapEntry {
  return Boolean(
    classDef &&
      classDef.k === 'c' &&
      classDef.m &&
      Object.keys(classDef.m).length > 0,
  );
}

export const SERVICE_NAMESPACE_MAP: Record<string, string> = {
  // Base Types
  Browser: 'Base',
  Logger: 'Base',
  MimeType: 'Base',
  Session: 'Base',

  // Standard & Add-on Services
  AddOnsResponseService: 'AddOns_Response_Service',
  CacheService: 'Cache',
  CalendarApp: 'Calendar',
  CardService: 'Card_Service',
  ConferenceDataService: 'Conference_Data',
  ContactsApp: 'Contacts',
  ContentService: 'Content',
  DataStudioApp: 'Data_Studio',
  DocumentApp: 'Document',
  DriveApp: 'Drive',
  FormApp: 'Forms',
  GmailApp: 'Gmail',
  GroupsApp: 'Groups',
  HtmlService: 'HTML',
  Jdbc: 'JDBC',
  LanguageApp: 'Language',
  LinearOptimizationService: 'Optimization',
  LockService: 'Lock',
  MailApp: 'Mail',
  PropertiesService: 'Properties',
  ScriptApp: 'Script',
  ScriptProperties: 'Properties',
  SitesApp: 'Sites',
  SlidesApp: 'Slides',
  SpreadsheetApp: 'Spreadsheet',
  UrlFetchApp: 'URL_Fetch',
  UserProperties: 'Properties',
  XmlService: 'XML_Service',

  // Global Enums
  Charset: 'Utilities',
  DigestAlgorithm: 'Utilities',
  MacAlgorithm: 'Utilities',
  RsaAlgorithm: 'Utilities',

  // Advanced Services whose global name differs from their top-level namespace
  Drive: 'Drive_v3',
  Drive_v2: 'Drive',
};

/**
 * Standard Service とトップレベル名前空間を共有する Advanced Services。
 * これらの型解決では `<Namespace>.<Class>`（Standard Service 側）よりも
 * `<Namespace>.Collection.*` / `<Namespace>.Schema.*` のネスト FQN を優先する。
 */
const NESTED_NAMESPACE_ADVANCED_SERVICES = new Set([
  'Calendar',
  'Content',
  'Drive',
  'Drive_v2',
  'Gmail',
  'Slides',
]);

/**
 * Advanced Service とトップレベル名前空間を共有する Standard Services。
 * `<Namespace>.Schema.*` / `<Namespace>.Collection.*` へ誤マッチしないよう、
 * 名前空間解決では直下の `<Namespace>.<Class>` のみを対象とする。
 */
const SHARED_NAMESPACE_STANDARD_SERVICES = new Set([
  'CalendarApp',
  'ContentService',
  'DriveApp',
  'GmailApp',
  'SlidesApp',
]);

function resolveNamespaceFqn(
  className: string,
  path: string,
  potentialFullMatches: string[],
): string | undefined {
  const rootService = path.split('.')[0];
  const inferredNamespace = SERVICE_NAMESPACE_MAP[rootService] ?? rootService;

  if (!inferredNamespace) {
    return undefined;
  }

  const exactFqn = `${inferredNamespace}.${className}`;
  const namespaceNestedMatch = potentialFullMatches.find(
    (k) => k.startsWith(`${inferredNamespace}.`) && k !== exactFqn,
  );

  if (NESTED_NAMESPACE_ADVANCED_SERVICES.has(rootService)) {
    if (namespaceNestedMatch) {
      return namespaceNestedMatch;
    }
    if (hasOwn(classMap, exactFqn)) {
      return exactFqn;
    }
    return undefined;
  }

  if (hasOwn(classMap, exactFqn)) {
    return exactFqn;
  }

  if (
    !SHARED_NAMESPACE_STANDARD_SERVICES.has(rootService) &&
    namespaceNestedMatch
  ) {
    return namespaceNestedMatch;
  }

  return undefined;
}

/**
 * 名前空間衝突により FQN で格納されているクラス名を path のサービス名から解決する
 */
export function resolveFqn(
  className: string,
  path: string,
): string | undefined {
  const potentialFullMatches = Object.keys(classMap).filter((k) =>
    k.endsWith(`.${className}`),
  );
  if (potentialFullMatches.length === 0) {
    return undefined;
  }

  const namespaceMatch = resolveNamespaceFqn(
    className,
    path,
    potentialFullMatches,
  );
  if (namespaceMatch) {
    return namespaceMatch;
  }

  // 推測できない場合は、最も一般的な Spreadsheet 名前空間を優先する
  const spreadsheetFqn = `Spreadsheet.${className}`;
  if (hasOwn(classMap, spreadsheetFqn)) {
    return spreadsheetFqn;
  }

  return potentialFullMatches[0];
}

function resolveClassEntry(
  className: string,
  path: string,
): { actualClassName: string; classDef: MapEntry | undefined } {
  let classDef = hasOwn(classMap, className) ? classMap[className] : undefined;
  let actualClassName = className;

  // チェーン内部での戻り値型解決時は、同名ルートサービス/Enum よりも呼び出し元サービスの名前空間 FQN を優先する
  if (path.includes('.')) {
    const potentialFullMatches = Object.keys(classMap).filter((k) =>
      k.endsWith(`.${className}`),
    );
    if (potentialFullMatches.length > 0) {
      const namespaceFqn = resolveNamespaceFqn(
        className,
        path,
        potentialFullMatches,
      );
      if (namespaceFqn) {
        actualClassName = namespaceFqn;
        classDef = classMap[actualClassName];
      }
    }
  }

  // 定義が見つからない場合はフォールバック込みで FQN 検索を試みる
  if (!classDef) {
    const resolvedFqn = resolveFqn(className, path);
    if (resolvedFqn) {
      actualClassName = resolvedFqn;
      classDef = classMap[actualClassName];
    }
  }

  return { actualClassName, classDef };
}

/**
 * `mockChain` のオーバーライドが返したプレーンオブジェクト（`DeepPartial`）を透過 Proxy でラップし、
 * ユーザー定義メンバーを優先しつつ未指定の GAS メンバーを自動モックへフォールバックさせる。
 * 純粋な Schema / DTO（メソッドを持たない型）には適用しない。
 */
function wrapPartialObject(
  value: Record<string, unknown>,
  actualClassName: string,
  classDef: MapEntry,
  path: string,
): Record<string, unknown> {
  if (wrappedPartials.has(value)) {
    return value;
  }

  let fallbackMock: Record<string, unknown> | undefined;
  const getFallbackMock = (): Record<string, unknown> => {
    if (!fallbackMock) {
      fallbackMock = createMock<Record<string, unknown>>(actualClassName, path);
    }
    return fallbackMock;
  };

  const wrappedMethods = new Map<
    string,
    {
      raw: (...args: unknown[]) => unknown;
      proxy: (...args: unknown[]) => unknown;
    }
  >();

  const proxy = new Proxy(value, {
    get: (target, prop, receiver) => {
      if (typeof prop === 'symbol' || prop === 'then' || prop === 'toJSON') {
        return Reflect.get(target, prop, receiver);
      }

      const paramName = String(prop);
      const ownDesc = Object.getOwnPropertyDescriptor(target, prop);

      if (ownDesc !== undefined) {
        const ownValue = Reflect.get(target, prop, receiver);
        const currentDesc =
          'get' in ownDesc
            ? Object.getOwnPropertyDescriptor(target, prop)
            : ownDesc;
        const isFrozenDataProperty =
          currentDesc !== undefined &&
          'value' in currentDesc &&
          !currentDesc.configurable &&
          !currentDesc.writable;
        const methodDef = hasOwn(classDef.m, paramName)
          ? classDef.m?.[paramName]
          : undefined;

        if (
          !isFrozenDataProperty &&
          typeof ownValue === 'function' &&
          methodDef?.rt &&
          !isPrimitiveOrLiteralType(methodDef.rt)
        ) {
          const fn = ownValue as (...args: unknown[]) => unknown;
          const cached = wrappedMethods.get(paramName);
          if (cached && cached.raw === fn) {
            return cached.proxy;
          }

          const childPath = nextPath(path, paramName);
          const wrappedFn = new Proxy(fn, {
            apply: (targetFn, thisArg, argArray) => {
              const result = Reflect.apply(targetFn, thisArg, argArray);
              return wrapOverrideResult(result, methodDef, childPath);
            },
          });

          wrappedMethods.set(paramName, { raw: fn, proxy: wrappedFn });
          return wrappedFn;
        }

        return ownValue;
      }

      const isKnownGasMember = Boolean(
        hasOwn(classDef.m, paramName) ||
          hasOwn(classDef.p, paramName) ||
          hasOwn(classDef.v, paramName) ||
          hasOwn(classMap, `${actualClassName}.${paramName}`),
      );
      if (isKnownGasMember) {
        return getFallbackMock()[paramName];
      }

      return Reflect.get(target, prop, receiver);
    },
  });

  wrappedPartials.add(proxy);
  return proxy;
}

function wrapValueByDims(
  value: unknown,
  actualClassName: string,
  classDef: MapEntry,
  dims: number,
  path: string,
): unknown {
  if (dims > 0 && Array.isArray(value)) {
    let changed = false;
    const mapped = value.map((item) => {
      const wrappedItem = wrapValueByDims(
        item,
        actualClassName,
        classDef,
        dims - 1,
        path,
      );
      if (wrappedItem !== item) {
        changed = true;
      }
      return wrappedItem;
    });
    return changed ? mapped : value;
  }

  if (isPlainObject(value)) {
    return wrapPartialObject(value, actualClassName, classDef, path);
  }

  return value;
}

function wrapOverrideResult(
  value: unknown,
  methodDef: MethodDef,
  path: string,
): unknown {
  if (
    typeof value !== 'object' ||
    value === null ||
    !methodDef.rt ||
    isPrimitiveOrLiteralType(methodDef.rt)
  ) {
    return value;
  }

  const { actualClassName, classDef } = resolveClassEntry(methodDef.rt, path);
  if (!hasMethods(classDef)) {
    return value;
  }

  const dims = methodDef.d || (methodDef.ii === 1 ? 1 : 0);
  return wrapValueByDims(value, actualClassName, classDef, dims, path);
}

/**
 * 指定されたクラス名のモックオブジェクト（Proxy）を生成する
 * @param className GASのクラス名 (e.g., "SpreadsheetApp", "Sheet")
 * @param currentPath 現在のメソッドチェーンのパス (e.g., "SpreadsheetApp.getActiveSpreadsheet")
 */
export function createMock<T = any>(
  className: string,
  currentPath?: string,
): T {
  const path = currentPath || className;
  const { actualClassName, classDef } = resolveClassEntry(className, path);

  // 定義が存在しない場合は汎用的なモックを返す
  if (!classDef) {
    const fallbackCache = new Map<string, unknown>();
    return new Proxy(vi.fn(), {
      get: (target, prop, receiver) => {
        if (typeof prop === 'string') {
          // 特殊なプロパティへのアクセスは無視
          if (prop === 'then' || prop === 'toJSON') {
            return Reflect.get(target, prop, receiver);
          }
          if (fallbackCache.has(prop)) {
            return fallbackCache.get(prop);
          }
          // すでにclassNameに含まれているか、pathに基づいて探索を試みるための
          // fallbackとして単純にprop名でcreateMockを呼び出す
          const nestedMock = createMock(prop, `${path}.${prop}`);
          fallbackCache.set(prop, nestedMock);
          return nestedMock;
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as unknown as T;
  }

  // Enumの場合は値をそのまま返す
  if (classDef.k === 'e' && classDef.v) {
    // Enum自体が個別の値として読み込まれる場合
    return classDef.v as unknown as T;
  }

  const target = vi.fn();
  const assignedProps = new Map<string, unknown>();
  const methodCache = new Map<
    string,
    {
      fn: ReturnType<typeof vi.fn>;
      defaultImpl: (...args: unknown[]) => unknown;
    }
  >();
  const propertyCache = new Map<string, unknown>();
  const nestedCache = new Map<string, unknown>();
  const overrideCache = new Map<string, { version: number; value: unknown }>();

  const getOrCreateMethod = (paramName: string) => {
    const methodDef = classDef.m?.[paramName];
    if (!methodDef) {
      return undefined;
    }

    // 専用 Map キャッシュから取得（Function.prototype 同名メソッド衝突を回避）
    const cached = methodCache.get(paramName);
    if (cached) {
      // vi.resetAllMocks() / mockReset: true で実装がクリアされた場合はデフォルト実装を復元
      if (cached.fn.getMockImplementation() === undefined) {
        cached.fn.mockImplementation(cached.defaultImpl);
      }
      return cached.fn;
    }

    const methodPath = nextPath(path, paramName);
    const defaultImpl = (..._args: unknown[]) => {
      // オーバーライドを確認
      const override = getOverride(methodPath);
      if (override.hasOverride) {
        const overrideValue = override.value;
        const rawResult =
          typeof overrideValue === 'function'
            ? overrideValue(..._args)
            : overrideValue;
        return wrapOverrideResult(rawResult, methodDef, methodPath);
      }

      // メソッド実行時の戻り値
      if (methodDef.rt) {
        if (methodDef.rt === 'void') {
          return undefined;
        }
        const dims = methodDef.d || (methodDef.ii === 1 ? 1 : 0);
        const baseValue = resolveReturnValue(methodDef.rt, methodPath);

        let result = baseValue;
        for (let i = 0; i < dims; i++) {
          result = [result];
        }
        return result;
      }

      return undefined; // void or no return type
    };

    const mockFn = vi.fn(defaultImpl);

    // モック名を設定（デバッグ用）
    mockFn.mockName(methodPath);

    methodCache.set(paramName, { fn: mockFn, defaultImpl });
    return mockFn;
  };

  const proxy = new Proxy(target, {
    get: (target, prop, receiver) => {
      // シンボルや特殊なプロパティへのアクセスは無視
      if (typeof prop === 'symbol' || prop === 'then' || prop === 'toJSON') {
        return Reflect.get(target, prop, receiver);
      }

      const paramName = String(prop);

      // 0. 明示的に代入された値があれば最優先で返す（Function.prototype 同名プロパティとは衝突させない）
      if (assignedProps.has(paramName)) {
        return assignedProps.get(paramName);
      }

      // 1. プロパティ定義にあるか確認
      if (hasOwn(classDef.p, paramName) && classDef.p) {
        const propType = classDef.p[paramName].t;
        const propPath = nextPath(path, paramName);

        const override = getOverride(propPath);
        if (override.hasOverride) {
          const cached = overrideCache.get(paramName);
          if (cached && cached.version === override.version) {
            return cached.value;
          }
          const wrapped = wrapOverrideResult(
            override.value,
            { rt: propType },
            propPath,
          );
          overrideCache.set(paramName, {
            version: override.version,
            value: wrapped,
          });
          return wrapped;
        }
        overrideCache.delete(paramName);

        if (!isPrimitiveOrLiteralType(propType)) {
          if (propertyCache.has(paramName)) {
            return propertyCache.get(paramName);
          }
          const resolved = resolveReturnValue(propType, propPath);
          propertyCache.set(paramName, resolved);
          return resolved;
        }

        return resolveReturnValue(propType, propPath);
      }

      // 2. Enumメンバーか確認 (analyzerでmembersが抽出されている場合)
      if (hasOwn(classDef.v, paramName) && classDef.v) {
        return classDef.v[paramName];
      }

      // 3. メソッドか確認
      if (hasOwn(classDef.m, paramName) && classDef.m) {
        return getOrCreateMethod(paramName);
      }

      // 4. ネストされたクラスやEnumの可能性を考慮してcreateMockを再帰的に呼ぶ
      // classNameを "Parent.Child" 形式で探してみる
      const nestedClassName = `${actualClassName}.${paramName}`;
      if (hasOwn(classMap, nestedClassName)) {
        const nestedPath = nextPath(path, paramName);
        const override = getOverride(nestedPath);
        if (override.hasOverride) {
          const cached = overrideCache.get(paramName);
          if (cached && cached.version === override.version) {
            return cached.value;
          }
          const wrapped = wrapOverrideResult(
            override.value,
            { rt: nestedClassName },
            nestedPath,
          );
          overrideCache.set(paramName, {
            version: override.version,
            value: wrapped,
          });
          return wrapped;
        }
        overrideCache.delete(paramName);

        if (nestedCache.has(paramName)) {
          return nestedCache.get(paramName);
        }
        const nestedMock = createMock(nestedClassName, nestedPath);
        nestedCache.set(paramName, nestedMock);
        return nestedMock;
      }

      // 5. 定義にないプロパティ
      return Reflect.get(target, prop, receiver);
    },

    has: (target, prop) => {
      if (
        typeof prop === 'string' &&
        prop !== 'then' &&
        prop !== 'toJSON' &&
        (assignedProps.has(prop) || hasOwn(classDef.m, prop))
      ) {
        return true;
      }
      return Reflect.has(target, prop);
    },

    getOwnPropertyDescriptor: (target, prop) => {
      if (typeof prop === 'string' && prop !== 'then' && prop !== 'toJSON') {
        const targetDesc = Object.getOwnPropertyDescriptor(target, prop);
        if (targetDesc && !targetDesc.configurable) {
          return targetDesc;
        }
        if (assignedProps.has(prop)) {
          return {
            configurable: true,
            enumerable: true,
            writable: true,
            value: assignedProps.get(prop),
          };
        }
        if (hasOwn(classDef.m, prop) && classDef.m) {
          return {
            configurable: true,
            enumerable: true,
            writable: true,
            value: getOrCreateMethod(prop),
          };
        }
      }
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },

    defineProperty: (target, prop, descriptor) => {
      if (
        typeof prop === 'string' &&
        prop !== 'then' &&
        prop !== 'toJSON' &&
        'value' in descriptor &&
        descriptor.configurable !== false
      ) {
        const targetDesc = Object.getOwnPropertyDescriptor(target, prop);
        if (!targetDesc || targetDesc.configurable) {
          if (methodCache.get(prop)?.fn === descriptor.value) {
            assignedProps.delete(prop);
          } else {
            assignedProps.set(prop, descriptor.value);
          }
          return true;
        }
      }
      return Reflect.defineProperty(target, prop, descriptor);
    },

    set: (target, prop, value, receiver) => {
      if (typeof prop === 'string' && prop !== 'then' && prop !== 'toJSON') {
        assignedProps.set(prop, value);
        return true;
      }
      return Reflect.set(target, prop, value, receiver);
    },

    deleteProperty: (target, prop) => {
      if (typeof prop === 'string' && assignedProps.has(prop)) {
        return assignedProps.delete(prop);
      }
      return Reflect.deleteProperty(target, prop);
    },

    apply: () => undefined,
  });

  return proxy as unknown as T;
}

function nextPath(path: string, paramName: string): string {
  return `${path}.${paramName}`;
}

/**
 * 戻り値の型名から実際の値を解決する
 */
function resolveReturnValue(type: string, path: string): unknown {
  const normalizedType = type.toLowerCase();

  // 1. プリミティブ型のデフォルト値
  if (
    normalizedType === 'number' ||
    normalizedType === 'integer' ||
    normalizedType === 'byte'
  ) {
    return 0;
  }
  if (normalizedType === 'string') {
    return '';
  }
  if (normalizedType === 'boolean') {
    return false;
  }
  if (normalizedType === 'void') {
    return undefined;
  }
  if (normalizedType === 'date') {
    return new Date();
  }
  if (normalizedType === 'object' || normalizedType === 'any') {
    return {};
  }
  // オブジェクトリテラル型 (e.g. { [key: string]: string })
  if (normalizedType.startsWith('{')) {
    return {};
  }

  // 2. クラスMap（FQN解決含む）または汎用モックを作成
  return createMock(type, path);
}
