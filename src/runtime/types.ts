/// <reference types="google-apps-script" />

type IsAny<T> = 0 extends 1 & T ? true : false;

type IsUnion<T, U = T> = T extends unknown
  ? [U] extends [T]
    ? false
    : true
  : never;

/**
 * 関数のオーバーロードシグネチャ（最大 10 個）を [Args, Return] タプルのユニオンとして抽出する。
 * `@types/google-apps-script` の最大オーバーロード数（8）に対して余裕を持たせて 10 スロットを確保する。
 */
type OverloadTuples<T> = T extends {
  (...args: infer A1): infer R1;
  (...args: infer A2): infer R2;
  (...args: infer A3): infer R3;
  (...args: infer A4): infer R4;
  (...args: infer A5): infer R5;
  (...args: infer A6): infer R6;
  (...args: infer A7): infer R7;
  (...args: infer A8): infer R8;
  (...args: infer A9): infer R9;
  (...args: infer A10): infer R10;
}
  ?
      | [A1, R1]
      | [A2, R2]
      | [A3, R3]
      | [A4, R4]
      | [A5, R5]
      | [A6, R6]
      | [A7, R7]
      | [A8, R8]
      | [A9, R9]
      | [A10, R10]
  : T extends (...args: infer A) => infer R
    ? [A, R]
    : never;

type ExtractArgs<Pairs> = Pairs extends [
  infer A extends readonly unknown[],
  unknown,
]
  ? A
  : never;

type ExtractReturn<Pairs> = Pairs extends [unknown, infer R] ? R : never;

type IsPureArray<T extends readonly unknown[]> = [T] extends [readonly []]
  ? false
  : T extends readonly [unknown, ...unknown[]]
    ? false
    : T[number][] extends T
      ? true
      : readonly T[number][] extends T
        ? true
        : false;

type HasLeadingRest<T extends readonly unknown[]> = [T] extends [never]
  ? false
  : [T] extends [readonly []]
    ? false
    : T extends readonly [unknown, ...unknown[]]
      ? false
      : [] extends T
        ? false
        : true;

type HasAnyLeadingRest<T extends readonly unknown[]> = true extends (
  T extends unknown
    ? HasLeadingRest<T>
    : never
)
  ? true
  : false;

type HasNonPureArray<T extends readonly unknown[]> = true extends (
  T extends unknown
    ? IsPureArray<T> extends false
      ? true
      : false
    : never
)
  ? true
  : false;

type ShouldTerminateRest<T extends readonly unknown[]> =
  HasAnyLeadingRest<T> extends true
    ? true
    : HasNonPureArray<T> extends false
      ? true
      : false;

type HeadOfTuple<T extends readonly unknown[]> = T extends readonly [
  infer H,
  ...unknown[],
]
  ? H
  : T extends readonly [(infer H)?, ...unknown[]]
    ? H
    : T extends readonly (infer E)[]
      ? E
      : never;

type TailOfTuple<T extends readonly unknown[]> = T extends readonly [
  unknown,
  ...infer Rest,
]
  ? Rest
  : T extends readonly [unknown?, ...infer Rest]
    ? Rest
    : T extends readonly unknown[]
      ? T
      : [];

/**
 * 複数オーバーロードの引数タプルユニオンを位置ごとにマージした単一タプルへ畳み込む。
 * 末尾再帰アキュムレータにより任意の有限引数数（11 引数以上含む）の型・必須/任意・長さを保持しつつ、
 * 省略可能な位置は任意要素 `?`、レスト境界（先頭レストタプル・純粋配列のみ）および `any` は
 * 要素型を保持したまま無限再帰を防ぎつつ終端させる。
 */
type MergeArgs<
  T extends readonly unknown[],
  Acc extends readonly unknown[] = [],
> =
  IsAny<T> extends true
    ? [...Acc, ...unknown[]]
    : [Exclude<T, readonly []>] extends [never]
      ? Acc
      : Exclude<T, readonly []> extends infer NonEmpty extends
            readonly unknown[]
        ? ShouldTerminateRest<NonEmpty> extends true
          ? [...Acc, ...(NonEmpty extends readonly (infer E)[] ? E : never)[]]
          : [] extends T
            ? MergeArgs<
                TailOfTuple<NonEmpty> | [],
                [...Acc, HeadOfTuple<NonEmpty>?]
              >
            : MergeArgs<TailOfTuple<NonEmpty>, [...Acc, HeadOfTuple<NonEmpty>]>
        : Acc;

/**
 * メソッド構文による双変コールバック型。
 * オーバーロード関数の位置別マージ引数に対して、特定オーバーロードのみの引数型（例: `email: string`）と
 * 文脈型推論（型注釈なしコールバック）の両立を可能にする。
 */
type BivariantCallback<Args extends readonly unknown[], Return> = {
  bivarianceHack(...args: Args): Return;
}['bivarianceHack'];

/**
 * オーバーロード関数の全シグネチャから戻り値型ユニオンを抽出する。
 */
export type OverloadReturnType<T> = ExtractReturn<OverloadTuples<T>>;

/**
 * 関数型を `DeepPartial` 戻り値付きモック関数型に変換する。
 * 単一シグネチャは反変性を厳密維持し、複数オーバーロードは位置別マージ＋双変シグネチャに変換する。
 */
export type DeepPartialFunction<T> =
  OverloadTuples<T> extends infer Pairs
    ? true extends IsUnion<Pairs>
      ? BivariantCallback<
          MergeArgs<ExtractArgs<Pairs>>,
          DeepPartial<ExtractReturn<Pairs>>
        >
      : T extends (...args: infer A) => infer R
        ? (...args: A) => DeepPartial<R>
        : never
    : never;

/**
 * 文字列パス（"SpreadsheetApp.getActiveSpreadsheet..."）を分解し、
 * オブジェクト階層から該当する型を抽出するユーティリティ型
 */
export type Get<T, P extends string> = T extends unknown
  ? P extends `${infer Key}.${infer Rest}`
    ? Key extends keyof NonNullable<T>
      ? // biome-ignore lint/suspicious/noExplicitAny: generic matching requires any
        NonNullable<T>[Key] extends (...args: any[]) => unknown
        ? Get<OverloadReturnType<NonNullable<T>[Key]>, Rest>
        : Get<NonNullable<T>[Key], Rest>
      : never
    : P extends keyof NonNullable<T>
      ? NonNullable<T>[P]
      : never
  : never;

/**
 * GAS の全サービスを統合するレジストリ
 * `@types/google-apps-script` の全グローバル宣言（`console`, `Date2` を除く）を網羅する
 */
export interface GasRegistry {
  // Base Types
  // google-apps-script.base.d.ts
  Browser: GoogleAppsScript.Base.Browser;
  Logger: GoogleAppsScript.Base.Logger;
  MimeType: GoogleAppsScript.Base.MimeType;
  Session: GoogleAppsScript.Base.Session;

  // Google Services (Google Workspace / Google APIs)
  // google-apps-script.calendar.d.ts
  CalendarApp: GoogleAppsScript.Calendar.CalendarApp;
  // google-apps-script.contacts.d.ts
  ContactsApp: GoogleAppsScript.Contacts.ContactsApp;
  // google-apps-script.data-studio.d.ts
  DataStudioApp: GoogleAppsScript.Data_Studio.DataStudioApp;
  // google-apps-script.document.d.ts
  DocumentApp: GoogleAppsScript.Document.DocumentApp;
  // google-apps-script.drive.d.ts
  DriveApp: GoogleAppsScript.Drive.DriveApp;
  // google-apps-script.forms.d.ts
  FormApp: GoogleAppsScript.Forms.FormApp;
  // google-apps-script.gmail.d.ts
  GmailApp: GoogleAppsScript.Gmail.GmailApp;
  // google-apps-script.groups.d.ts
  GroupsApp: GoogleAppsScript.Groups.GroupsApp;
  // google-apps-script.language.d.ts
  LanguageApp: GoogleAppsScript.Language.LanguageApp;
  // google-apps-script.maps.d.ts
  Maps: GoogleAppsScript.Maps.Maps;
  // google-apps-script.sites.d.ts
  SitesApp: GoogleAppsScript.Sites.SitesApp;
  // google-apps-script.slides.d.ts
  SlidesApp: GoogleAppsScript.Slides.SlidesApp;
  // google-apps-script.spreadsheet.d.ts
  SpreadsheetApp: GoogleAppsScript.Spreadsheet.SpreadsheetApp;

  // Script & Add-on Services (Other *App / *Service)
  // google-apps-script.add-ons-response-service.d.ts
  AddOnsResponseService: GoogleAppsScript.AddOns_Response_Service.AddOnsResponseService;
  // google-apps-script.cache.d.ts
  CacheService: GoogleAppsScript.Cache.CacheService;
  // google-apps-script.card-service.d.ts
  CardService: GoogleAppsScript.Card_Service.CardService;
  // google-apps-script.charts.d.ts
  Charts: GoogleAppsScript.Charts.Charts;
  // google-apps-script.conference-data.d.ts
  ConferenceDataService: GoogleAppsScript.Conference_Data.ConferenceDataService;
  // google-apps-script.content.d.ts
  ContentService: GoogleAppsScript.Content.ContentService;
  // google-apps-script.html.d.ts
  HtmlService: GoogleAppsScript.HTML.HtmlService;
  // google-apps-script.jdbc.d.ts
  Jdbc: GoogleAppsScript.JDBC.Jdbc;
  // google-apps-script.optimization.d.ts
  LinearOptimizationService: GoogleAppsScript.Optimization.LinearOptimizationService;
  // google-apps-script.lock.d.ts
  LockService: GoogleAppsScript.Lock.LockService;
  // google-apps-script.mail.d.ts
  MailApp: GoogleAppsScript.Mail.MailApp;
  // google-apps-script.properties.d.ts
  PropertiesService: GoogleAppsScript.Properties.PropertiesService;
  // google-apps-script.script.d.ts
  ScriptApp: GoogleAppsScript.Script.ScriptApp;
  // google-apps-script.url-fetch.d.ts
  UrlFetchApp: GoogleAppsScript.URL_Fetch.UrlFetchApp;
  // google-apps-script.utilities.d.ts
  Utilities: GoogleAppsScript.Utilities.Utilities;
  // google-apps-script.xml-service.d.ts
  XmlService: GoogleAppsScript.XML_Service.XmlService;

  // Global Enums
  // google-apps-script.utilities.d.ts
  Charset: typeof GoogleAppsScript.Utilities.Charset;
  DigestAlgorithm: typeof GoogleAppsScript.Utilities.DigestAlgorithm;
  MacAlgorithm: typeof GoogleAppsScript.Utilities.MacAlgorithm;
  RsaAlgorithm: typeof GoogleAppsScript.Utilities.RsaAlgorithm;

  // Deprecated Legacy Globals
  // google-apps-script.properties.d.ts
  /** @deprecated Use `PropertiesService.getScriptProperties()` instead. */
  ScriptProperties: GoogleAppsScript.Properties.ScriptProperties;
  /** @deprecated Use `PropertiesService.getUserProperties()` instead. */
  UserProperties: GoogleAppsScript.Properties.UserProperties;

  // API Types (Advanced Google Services)
  // apis/directory_v1.d.ts
  AdminDirectory: GoogleAppsScript.AdminDirectory | undefined;
  // apis/groupsmigration_v1.d.ts
  AdminGroupsMigration: GoogleAppsScript.AdminGroupsMigration | undefined;
  // apis/groupssettings_v1.d.ts
  AdminGroupsSettings: GoogleAppsScript.AdminGroupsSettings | undefined;
  // apis/licensing_v1.d.ts
  AdminLicenseManager: GoogleAppsScript.AdminLicenseManager | undefined;
  // apis/reports_v1.d.ts
  AdminReports: GoogleAppsScript.AdminReports | undefined;
  // apis/reseller_v1.d.ts
  AdminReseller: GoogleAppsScript.AdminReseller | undefined;
  // apis/adsense_v1_4.d.ts
  Adsense: GoogleAppsScript.Adsense | undefined;
  // apis/bigquery_v2.d.ts
  BigQuery: GoogleAppsScript.BigQuery | undefined;
  // apis/calendar_v3.d.ts
  Calendar: GoogleAppsScript.Calendar | undefined;
  // apis/classroom_v1.d.ts
  Classroom: GoogleAppsScript.Classroom | undefined;
  // apis/content_v2_1.d.ts
  Content: GoogleAppsScript.Content | undefined;
  // apis/dfareporting_v3_5.d.ts
  Dfareporting: GoogleAppsScript.Dfareporting | undefined;
  // apis/docs_v1.d.ts
  Docs: GoogleAppsScript.Docs | undefined;
  // apis/drive_v3.d.ts
  Drive: GoogleAppsScript.Drive | undefined;
  // apis/driveactivity_v2.d.ts
  DriveActivity: GoogleAppsScript.DriveActivity | undefined;
  // apis/drive_v2.d.ts
  Drive_v2: GoogleAppsScript.Drive_v2 | undefined;
  // apis/gmail_v1.d.ts
  Gmail: GoogleAppsScript.Gmail | undefined;
  // apis/people_v1.d.ts
  People: GoogleAppsScript.People | undefined;
  // apis/sheets_v4.d.ts
  Sheets: GoogleAppsScript.Sheets | undefined;
  // apis/slides_v1.d.ts
  Slides: GoogleAppsScript.Slides | undefined;
  // apis/tagmanager_v2.d.ts
  TagManager: GoogleAppsScript.TagManager | undefined;
  // apis/tasks_v1.d.ts
  Tasks: GoogleAppsScript.Tasks | undefined;
  // apis/youtube_v3.d.ts
  YouTube: GoogleAppsScript.YouTube | undefined;
  // apis/youtubeanalytics_v2.d.ts
  YouTubeAnalytics: GoogleAppsScript.YouTubeAnalytics | undefined;
  // apis/youtubepartner_v1.d.ts
  YoutubePartner: GoogleAppsScript.YoutubePartner | undefined;
}

export type DeepPartial<T> =
  IsAny<T> extends true
    ? // biome-ignore lint/suspicious/noExplicitAny: preserve any without expanding conditional branches
      any
    : [T] extends [never]
      ? never
      : // biome-ignore lint/suspicious/noExplicitAny: generic matching requires any
        T extends (...args: any[]) => unknown
        ? DeepPartialFunction<T>
        : T extends (infer U)[]
          ? DeepPartial<U>[]
          : T extends readonly (infer U)[]
            ? readonly DeepPartial<U>[]
            : T extends Date
              ? T
              : T extends object
                ? {
                    [P in keyof T]?: DeepPartial<T[P]>;
                  }
                : T;
