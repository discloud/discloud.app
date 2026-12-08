import { discloudConfigRequiredScopes, type DiscloudConfigScopes } from "@discloudapp/api-types/v2";
import { fromZodError } from "zod-validation-error";
import { DiscloudConfigPredicate } from "./assertions";
import type { IDiscloudConfig } from "./interfaces/config";
import type { ParsedDiscloudConfigData } from "./types";

const _common = "common";

export abstract class BaseDiscloudConfig implements IDiscloudConfig {
  static readonly filename = "discloud.config";

  static validade(data: ParsedDiscloudConfigData) {
    const parsed = DiscloudConfigPredicate.safeParse(data);
    if (!parsed.success) throw fromZodError(parsed.error);
  }

  constructor(protected readonly _data: ParsedDiscloudConfigData) { }

  /** @readonly */
  get data(): ParsedDiscloudConfigData { return this._data; }

  protected set data(data: ParsedDiscloudConfigData) {
    // @ts-expect-error ts(2540)
    this._data = data;
  }

  get missingProps(): DiscloudConfigScopes[] { return this.#requiredProps.filter(key => !this._data[key]); }

  get #requiredProps() { return discloudConfigRequiredScopes[this._data.TYPE || _common] ?? discloudConfigRequiredScopes.common; }

  delete(key: keyof ParsedDiscloudConfigData) { delete this._data[key]; }

  get<K extends keyof ParsedDiscloudConfigData>(key: K): ParsedDiscloudConfigData[K] { return this._data[key]; }

  set<K extends keyof ParsedDiscloudConfigData>(key: K, value: ParsedDiscloudConfigData[K]) { this.update({ [key]: value }); }

  update(config: Partial<ParsedDiscloudConfigData>) {
    BaseDiscloudConfig.validade(Object.assign({}, this._data, config));
    Object.assign(this._data, config);
  }

  validate(): Promise<void>
  validate(doNotThrowIfInvalid: true): Promise<boolean>
  async validate(doNotThrowIfInvalid?: boolean): Promise<boolean | void> {
    if (doNotThrowIfInvalid) {
      try {
        await this.validate();
        return true;
      } catch {
        return false;
      }
    }

    BaseDiscloudConfig.validade(this._data);
  }
}
