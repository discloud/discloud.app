import type { DiscloudConfigScopes } from "@discloudapp/api-types/v2";
import type { ParsedDiscloudConfigData } from "../types";

export interface IDiscloudConfig {
  get missingProps(): DiscloudConfigScopes[]

  delete(key: keyof ParsedDiscloudConfigData): void
  get<K extends keyof ParsedDiscloudConfigData>(key: K): ParsedDiscloudConfigData[K]
  set<K extends keyof ParsedDiscloudConfigData>(key: K, value: ParsedDiscloudConfigData[K]): void
  update(config: Partial<ParsedDiscloudConfigData>): void

  validate(): Promise<void>
  validate(doNotThrowIfInvalid: true): Promise<boolean>
}
