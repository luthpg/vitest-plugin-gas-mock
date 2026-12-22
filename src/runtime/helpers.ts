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
    : // biome-ignore lint/suspicious/noExplicitAny: allow arbitrary fallback for non-function targets
      DeepPartial<Target> | any;

/**
 * モックの戻り値をオーバーライドするためのレジストリ
 * キー: "ClassName.methodName" または "ClassName.methodName.chainedMethodName"
 * 値: 返すべき値
 */
const overrideRegistry = new Map<string, any>();

/**
 * 特定のメソッドチェーンの戻り値を指定した値に設定する
 * @param path 文字列によるパス記法 (例: "SpreadsheetApp.getActiveSpreadsheet.getSheetByName")
 * @param value 返すべき値、または値を返す関数
 */
export function mockChain<P extends string, Target = Get<GasRegistry, P>>(
  path: P,
  value: MockChainValue<NoInfer<Target>>,
) {
  overrideRegistry.set(path, value);
}

/**
 * オーバーライドされた値を取得する
 */
export function getOverride(path: string): {
  hasOverride: boolean;
  value: any;
} {
  if (overrideRegistry.has(path)) {
    return { hasOverride: true, value: overrideRegistry.get(path) };
  }
  return { hasOverride: false, value: undefined };
}

/**
 * レジストリをクリアする（テスト間の分離用）
 */
export function clearMocks() {
  overrideRegistry.clear();
}
