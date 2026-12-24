import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  type BackupData,
  type BackupFile,
} from "./backupFormat";
import { validateBackup } from "./validateBackup";

export type SerializedBackup =
  { ok: true; text: string } | { ok: false; issuePaths: string[] };

/**
 * The file's text, offered only when reading it back passes the validator
 * (data-export scope item 7), so no download can be a file import refuses.
 */
export function serializeBackup(content: {
  data: BackupData;
  exportedAt: string;
  appVersion: string;
}): SerializedBackup {
  const file: BackupFile = {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: content.exportedAt,
    appVersion: content.appVersion,
    data: content.data,
  };
  const text = JSON.stringify(file);
  const check = validateBackup(JSON.parse(text));
  return check.status === "valid"
    ? { ok: true, text }
    : { ok: false, issuePaths: check.issuePaths };
}
