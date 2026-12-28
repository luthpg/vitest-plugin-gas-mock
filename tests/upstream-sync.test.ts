import path from 'node:path';
import {
  type ModuleDeclaration,
  Project,
  type SourceFile,
  SyntaxKind,
} from 'ts-morph';
import { beforeAll, describe, expect, it } from 'vitest';
import { SERVICE_NAMESPACE_MAP } from '../src/runtime/factory';

const EXCLUDED_GLOBALS = new Set(['console', 'Date2']);

const UPSTREAM_TYPES_GLOB = path.resolve(
  __dirname,
  '../node_modules/@types/google-apps-script/**/*.d.ts',
);
const RUNTIME_TYPES_FILE = path.resolve(__dirname, '../src/runtime/types.ts');

interface UpstreamGlobal {
  name: string;
  typeText: string;
  expectedNamespace: string;
  fileName: string;
}

function collectInterfaceOverloads(
  moduleDecl: ModuleDeclaration,
  prefix: string,
  countsByInterface: Map<string, Map<string, number>>,
): void {
  const currentPrefix = prefix
    ? `${prefix}.${moduleDecl.getName()}`
    : moduleDecl.getName();

  for (const iface of moduleDecl.getInterfaces()) {
    const fqn = `${currentPrefix}.${iface.getName()}`;
    let methodCounts = countsByInterface.get(fqn);
    if (!methodCounts) {
      methodCounts = new Map<string, number>();
      countsByInterface.set(fqn, methodCounts);
    }

    for (const method of iface.getMethods()) {
      const methodName = method.getName();
      methodCounts.set(methodName, (methodCounts.get(methodName) ?? 0) + 1);
    }
  }

  for (const childModule of moduleDecl.getModules()) {
    collectInterfaceOverloads(childModule, currentPrefix, countsByInterface);
  }
}

function extractExpectedNamespace(
  typeText: string,
  fileSubNamespaces: string[],
): string {
  const normalized = typeText
    .replace(/^typeof\s+/, '')
    .replace(/\s*\|\s*undefined\b/g, '')
    .replace(/\s*\|\s*null\b/g, '')
    .trim();

  // Standard Services / Global Enums: GoogleAppsScript.<TopNamespace>.<Member>
  const threePartMatch = normalized.match(
    /^GoogleAppsScript\.([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/,
  );
  if (threePartMatch) {
    return threePartMatch[1];
  }

  // Advanced Services: GoogleAppsScript.<Interface> (e.g. Drive, Drive_v2).
  // The 2nd segment names an interface directly under GoogleAppsScript, while
  // its Collection/Schema types live in the file's single top-level sub-namespace
  // (e.g. drive_v3.d.ts -> Drive_v3, drive_v2.d.ts -> Drive).
  const isTwoPartGasInterfaceRef = /^GoogleAppsScript\.[A-Za-z0-9_]+$/.test(
    normalized,
  );
  if (isTwoPartGasInterfaceRef && fileSubNamespaces.length === 1) {
    return fileSubNamespaces[0];
  }

  throw new Error(
    `Could not determine top-level GoogleAppsScript namespace for type "${typeText}" (file sub-namespaces: [${fileSubNamespaces.join(', ')}])`,
  );
}

describe('Upstream @types/google-apps-script Sync Guardrail', () => {
  let upstreamSourceFiles: SourceFile[] = [];
  let runtimeTypesSourceFile: SourceFile;
  let upstreamGlobals: UpstreamGlobal[] = [];

  beforeAll(() => {
    const project = new Project({
      compilerOptions: {
        target: 99,
        strict: true,
      },
    });

    upstreamSourceFiles = project.addSourceFilesAtPaths(UPSTREAM_TYPES_GLOB);
    runtimeTypesSourceFile = project.addSourceFileAtPath(RUNTIME_TYPES_FILE);

    const globalsMap = new Map<string, UpstreamGlobal>();
    for (const sf of upstreamSourceFiles) {
      const subNamespaces = [
        ...new Set(
          sf
            .getModules()
            .filter((m) => m.getName() === 'GoogleAppsScript')
            .flatMap((m) => m.getModules().map((sub) => sub.getName())),
        ),
      ];

      for (const decl of sf.getVariableDeclarations()) {
        const name = decl.getName();
        if (EXCLUDED_GLOBALS.has(name)) {
          continue;
        }
        const typeText = decl.getTypeNode()?.getText() ?? '';
        globalsMap.set(name, {
          name,
          typeText,
          expectedNamespace: extractExpectedNamespace(typeText, subNamespaces),
          fileName: sf.getBaseName(),
        });
      }
    }

    upstreamGlobals = [...globalsMap.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, 15_000);

  it('keeps max method overloads within OverloadTuples capacity', () => {
    expect(upstreamSourceFiles.length).toBeGreaterThan(0);

    const overloadTuplesAlias =
      runtimeTypesSourceFile.getTypeAliasOrThrow('OverloadTuples');
    const firstTypeLiteral =
      overloadTuplesAlias.getFirstDescendantByKindOrThrow(
        SyntaxKind.TypeLiteral,
      );
    const overloadCapacity = firstTypeLiteral.getCallSignatures().length;
    expect(overloadCapacity).toBeGreaterThanOrEqual(10);

    const countsByInterface = new Map<string, Map<string, number>>();
    for (const sf of upstreamSourceFiles) {
      for (const mod of sf.getModules()) {
        if (mod.getName() === 'GoogleAppsScript') {
          collectInterfaceOverloads(mod, '', countsByInterface);
        }
      }
    }

    expect(countsByInterface.size).toBeGreaterThan(0);

    let maxOverloads = 0;
    const exceedingMethods: string[] = [];

    for (const [fqn, methodCounts] of countsByInterface) {
      for (const [methodName, count] of methodCounts) {
        if (count > maxOverloads) {
          maxOverloads = count;
        }
        if (count > overloadCapacity) {
          exceedingMethods.push(`${fqn}.${methodName} (${count})`);
        }
      }
    }

    expect(maxOverloads).toBeGreaterThan(0);
    expect(exceedingMethods).toEqual([]);
    expect(maxOverloads).toBeLessThanOrEqual(overloadCapacity);
  });

  it('keeps GasRegistry keys in exact sync with upstream global declare vars', () => {
    const gasRegistry =
      runtimeTypesSourceFile.getInterfaceOrThrow('GasRegistry');
    const registryKeys = new Set(
      gasRegistry.getProperties().map((prop) => prop.getName()),
    );
    const upstreamKeys = new Set(upstreamGlobals.map((g) => g.name));

    const missingInRegistry = [...upstreamKeys]
      .filter((name) => !registryKeys.has(name))
      .sort();
    const extraInRegistry = [...registryKeys]
      .filter((name) => !upstreamKeys.has(name))
      .sort();

    expect(upstreamKeys.size).toBeGreaterThan(0);
    expect(missingInRegistry).toEqual([]);
    expect(extraInRegistry).toEqual([]);
  });

  it('resolves every upstream global service namespace via SERVICE_NAMESPACE_MAP', () => {
    const upstreamKeys = new Set(upstreamGlobals.map((g) => g.name));
    const mismatches: string[] = [];

    for (const globalDecl of upstreamGlobals) {
      const resolvedNamespace =
        SERVICE_NAMESPACE_MAP[globalDecl.name] ?? globalDecl.name;
      if (resolvedNamespace !== globalDecl.expectedNamespace) {
        mismatches.push(
          `${globalDecl.name} (${globalDecl.fileName}): resolved="${resolvedNamespace}", expected="${globalDecl.expectedNamespace}"`,
        );
      }
    }

    const staleServiceMapKeys = Object.keys(SERVICE_NAMESPACE_MAP)
      .filter((key) => !upstreamKeys.has(key))
      .sort();

    expect(mismatches).toEqual([]);
    expect(staleServiceMapKeys).toEqual([]);
  });
});
