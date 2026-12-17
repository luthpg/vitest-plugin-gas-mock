/// <reference types="google-apps-script" />

/**
 * 文字列パス（"SpreadsheetApp.getActiveSpreadsheet..."）を分解し、
 * オブジェクト階層から該当する型を抽出するユーティリティ型
 */
export type Get<T, P extends string> = P extends `${infer Key}.${infer Rest}`
  ? Key extends keyof NonNullable<T>
    ? // biome-ignore lint/suspicious/noExplicitAny: generic matching requires any
      NonNullable<T>[Key] extends (...args: any[]) => infer R
      ? Get<R, Rest>
      : Get<NonNullable<T>[Key], Rest>
    : never
  : P extends keyof NonNullable<T>
    ? NonNullable<T>[P]
    : never;

/**
 * GAS の全サービスを統合するレジストリ
 * 必要に応じて他のサービスも追加
 */
export interface GasRegistry {
  // Base Types
  // google-apps-script.base.d.ts
  Browser: GoogleAppsScript.Base.Browser;
  Logger: GoogleAppsScript.Base.Logger;
  Session: GoogleAppsScript.Base.Session;
  MimeType: GoogleAppsScript.Base.MimeType;

  // Google Services (Google APIs)
  // google-apps-script.cache.d.ts
  CacheService: GoogleAppsScript.Cache.CacheService;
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

  // Script Services (Other *App / *Service)
  // google-apps-script.card-service.d.ts
  CardService: GoogleAppsScript.Card_Service.CardService;
  // google-apps-script.charts.d.ts
  Charts: GoogleAppsScript.Charts.Charts;
  // google-apps-script.content.d.ts
  ContentService: GoogleAppsScript.Content.ContentService;
  // google-apps-script.html.d.ts
  HtmlService: GoogleAppsScript.HTML.HtmlService;
  // google-apps-script.jdbc.d.ts
  Jdbc: GoogleAppsScript.JDBC.Jdbc;
  // google-apps-script.lock.d.ts
  LockService: GoogleAppsScript.Lock.LockService;
  // google-apps-script.mail.d.ts
  MailApp: GoogleAppsScript.Mail.MailApp;
  // google-apps-script.optimization.d.ts
  LinearOptimizationService: GoogleAppsScript.Optimization.LinearOptimizationService;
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

  // API Types (Advanced Google Services)
  // apis/adsense_v1_4.d.ts
  Adsense: GoogleAppsScript.Adsense | undefined;
  // apis/analytics_v3.d.ts
  // Analytics: GoogleAppsScript.Analytics | undefined;
  // apis/analyticsreporting_v4.d.ts
  // AnalyticsReporting: GoogleAppsScript.AnalyticsReporting | undefined;
  // apis/appsactivity_v1.d.ts
  // Appsactivity: GoogleAppsScript.Appsactivity | undefined;
  // apis/bigquery_v2.d.ts
  BigQuery: GoogleAppsScript.BigQuery | undefined;
  // apis/calendar_v3.d.ts
  Calendar: GoogleAppsScript.Calendar | undefined;
  // apis/chat_v1.d.ts
  // Chat: GoogleAppsScript.Chat | undefined;
  // apis/classroom_v1.d.ts
  Classroom: GoogleAppsScript.Classroom | undefined;
  // apis/content_v2.d.ts
  Content: GoogleAppsScript.Content | undefined;
  // apis/dfareporting_v3_3.d.ts
  Dfareporting: GoogleAppsScript.Dfareporting | undefined;
  // apis/directory_v1.d.ts
  AdminDirectory: GoogleAppsScript.AdminDirectory | undefined;
  // apis/docs_v1.d.ts
  Docs: GoogleAppsScript.Docs | undefined;
  // apis/drive_v2.d.ts
  Drive_v2: GoogleAppsScript.Drive_v2 | undefined;
  // apis/drive_v3.d.ts
  Drive: GoogleAppsScript.Drive | undefined;
  // apis/driveactivity_v2.d.ts
  DriveActivity: GoogleAppsScript.DriveActivity | undefined;
}

export type DeepPartial<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => DeepPartial<R>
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
