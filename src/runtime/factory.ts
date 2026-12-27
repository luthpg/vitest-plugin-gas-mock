import { vi } from 'vitest';
import { getOverride } from './helpers';
import { classMap } from './loader';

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
    if (classMap[exactFqn]) {
      return exactFqn;
    }
    return undefined;
  }

  if (classMap[exactFqn]) {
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
  if (classMap[spreadsheetFqn]) {
    return spreadsheetFqn;
  }

  return potentialFullMatches[0];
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
  let classDef = classMap[className];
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

  // 定義が存在しない場合は汎用的なモックを返す
  if (!classDef) {
    return new Proxy(vi.fn(), {
      get: (target, prop, receiver) => {
        if (typeof prop === 'string') {
          // 特殊なプロパティへのアクセスは無視
          if (prop === 'then' || prop === 'toJSON') {
            return Reflect.get(target, prop, receiver);
          }
          // すでにclassNameに含まれているか、pathに基づいて探索を試みるための
          // fallbackとして単純にprop名でcreateMockを呼び出す
          return createMock(prop, `${path}.${prop}`);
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
  const proxy = new Proxy(target, {
    get: (target, prop, receiver) => {
      // シンボルや特殊なプロパティへのアクセスは無視
      if (typeof prop === 'symbol' || prop === 'then' || prop === 'toJSON') {
        return Reflect.get(target, prop, receiver);
      }

      const paramName = String(prop);

      // 1. プロパティ定義にあるか確認
      if (classDef.p?.[paramName]) {
        const propType = classDef.p[paramName].t;
        return resolveReturnValue(propType, `${path}.${paramName}`);
      }

      // 2. Enumメンバーか確認 (analyzerでmembersが抽出されている場合)
      if (classDef.v && paramName in classDef.v) {
        return classDef.v[paramName];
      }

      // 3. メソッドか確認
      if (classDef.m?.[paramName]) {
        const methodDef = classDef.m[paramName];

        // すでに値がセットされていればそれを返す
        if (Reflect.has(target, prop)) {
          return Reflect.get(target, prop, receiver);
        }

        const mockFn = vi.fn((..._args: unknown[]) => {
          // 現在のパスを計算
          const nextPath = `${path}.${paramName}`;

          // オーバーライドを確認
          const override = getOverride(nextPath);
          if (override.hasOverride) {
            const overrideValue = override.value;
            if (typeof overrideValue === 'function') {
              return overrideValue(..._args);
            }
            return overrideValue;
          }

          // メソッド実行時の戻り値
          if (methodDef.rt) {
            if (methodDef.rt === 'void') {
              return undefined;
            }
            const dims = methodDef.d || (methodDef.ii === 1 ? 1 : 0);
            const baseValue = resolveReturnValue(methodDef.rt, nextPath);

            let result = baseValue;
            for (let i = 0; i < dims; i++) {
              result = [result];
            }
            return result;
          }

          return undefined; // void or no return type
        });

        // モック名を設定（デバッグ用）
        mockFn.mockName(nextPath(path, paramName));

        (target as any)[paramName] = mockFn;
        return mockFn;
      }

      // 4. ネストされたクラスやEnumの可能性を考慮してcreateMockを再帰的に呼ぶ
      // classNameを "Parent.Child" 形式で探してみる
      const nestedClassName = `${actualClassName}.${paramName}`;
      if (classMap[nestedClassName]) {
        return createMock(nestedClassName, `${path}.${paramName}`);
      }

      // 5. 定義にないプロパティ
      return Reflect.get(target, prop, receiver);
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
