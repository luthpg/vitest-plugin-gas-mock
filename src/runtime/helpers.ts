/**
 * モックの戻り値をオーバーライドするためのレジストリ
 * キー: "ClassName.methodName" または "ClassName.methodName.chainedMethodName"
 * 値: 返すべき値
 */
import type { MockInstance } from 'vitest';
import type {
  DeepPartial,
  DeepPartialFunction,
  GasRegistry,
  Get,
  OverloadReturnType,
} from './types';

type MockChainValue<Target> = 0 extends 1 & Target
  ? // biome-ignore lint/suspicious/noExplicitAny: allow any value when target is any
    any
  : // biome-ignore lint/suspicious/noExplicitAny: generic matching requires any
    Target extends (...args: any[]) => unknown
    ?
        | DeepPartialFunction<Target>
        | DeepPartial<OverloadReturnType<Target>>
        // biome-ignore lint/suspicious/noExplicitAny: accept any Vitest Mock/MockInstance including ReturnType<typeof vi.fn>
        | MockInstance<any>
    : DeepPartial<Target>;

/**
 * モックの戻り値をオーバーライドするためのレジストリ
 * キー: "ClassName.methodName" または "ClassName.methodName.chainedMethodName"
 * 値: 返すべき値
 */
let overrideRevision = 0;
const overrideRegistry = new Map<string, { value: any; version: number }>();

/**
 * 特定のメソッドチェーンの戻り値を指定した値に設定する
 * @param path 文字列によるパス記法 (例: "SpreadsheetApp.getActiveSpreadsheet.getSheetByName")
 * @param value 返すべき値、または値を返す関数
 */
export function mockChain<P extends string, Target = Get<GasRegistry, P>>(
  path: P,
  value: MockChainValue<NoInfer<Target>>,
) {
  overrideRegistry.set(path, { value, version: ++overrideRevision });
}

/**
 * オーバーライドされた値を取得する
 */
export function getOverride(path: string): {
  hasOverride: boolean;
  value: any;
  version: number;
} {
  const entry = overrideRegistry.get(path);
  if (entry !== undefined) {
    return { hasOverride: true, value: entry.value, version: entry.version };
  }
  return { hasOverride: false, value: undefined, version: 0 };
}

/**
 * レジストリをクリアする（テスト間の分離用）
 */
export function clearMocks() {
  overrideRegistry.clear();
}
