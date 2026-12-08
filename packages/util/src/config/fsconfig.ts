import { type FSWatcher, type PathLike, type Stats, watch, type WatchOptionsWithStringEncoding } from "fs";
import { access, constants, open, stat, writeFile } from "fs/promises";
import { basename, dirname, join } from "path";
import { BaseDiscloudConfig } from "./base";
import CommentRepository from "./comments/repository";
import { MissingMainError } from "./errors";
import type { IDiscloudConfigDataParser } from "./interfaces/comments/parser";
import type { ICommentRepository } from "./interfaces/comments/repository";
import DiscloudConfigDataParser from "./parser";
import type { ParsedDiscloudConfigData } from "./types";

const _accessMode = constants.R_OK | constants.W_OK;
const _change = "change";
const _close = "close";
const _enconding = "utf8";
const _readFileSystemFlag = "r";
const _watchOptions: WatchOptionsWithStringEncoding = { persistent: false };

function _isFileByStat(fileStat: Stats) { return fileStat.isFile(); }

async function _pathExists(path: PathLike) {
  try {
    await access(path, _accessMode);
    return true;
  } catch {
    return false;
  }
}

async function _readFirstFileChunk(path: PathLike) {
  const fileHandle = await open(path, _readFileSystemFlag);
  const result = await fileHandle.read();
  await fileHandle.close();
  return result.buffer;
}

export class FSDiscloudConfig extends BaseDiscloudConfig implements Disposable {
  static readonly filename = "discloud.config";

  static async fromPath(path: string) {
    path = await FSDiscloudConfig.#resolveConfigPath(path);

    const repository: ICommentRepository = new CommentRepository();
    const parser: IDiscloudConfigDataParser = new DiscloudConfigDataParser(repository);

    try {
      const buffer = await _readFirstFileChunk(path);
      const content = buffer.toString(_enconding);

      const data: ParsedDiscloudConfigData = parser.parse(content);

      return new FSDiscloudConfig(path, repository, parser, data);
    } catch (_) {
      return new FSDiscloudConfig(path, repository, parser, {});
    }
  }

  static async #resolveConfigPath(path: string) {
    try { return FSDiscloudConfig.#resolveConfigPathWithStat(path, await stat(path)); }
    catch { return FSDiscloudConfig.#resolveConfigPathWithoutStat(path); }
  }

  /* static #resolveConfigPathSync(path: string) {
    try { return DiscloudConfig.#resolveConfigPathWithStat(path, statSync(path)); }
    catch { return DiscloudConfig.#resolveConfigPathWithoutStat(path); }
  } */

  static #resolveConfigPathWithoutStat(path: string) {
    if (basename(path) !== FSDiscloudConfig.filename)
      path = join(path, FSDiscloudConfig.filename);
    return path;
  }

  static #resolveConfigPathWithStat(path: string, fileStat: Stats) {
    if (fileStat?.isFile() && basename(path) !== FSDiscloudConfig.filename)
      path = dirname(path);
    return FSDiscloudConfig.#resolveConfigPathWithoutStat(path);
  }

  static validade(data: ParsedDiscloudConfigData) {
    BaseDiscloudConfig.validade(data);
  }

  protected constructor(
    readonly path: string,
    repository: ICommentRepository,
    parser: IDiscloudConfigDataParser,
    initialData: ParsedDiscloudConfigData,
  ) {
    super(initialData);
    this.#dir = dirname(this.path);
    this.#repository = repository;
    this.#parser = parser;
  }

  #dir: string;

  readonly #repository: ICommentRepository;
  readonly #parser: IDiscloudConfigDataParser;

  declare protected _watcher?: FSWatcher;

  exists(): Promise<boolean> { return _pathExists(this.path); }

  async existsMain() {
    if (!this._data.MAIN) return false;
    try { return await stat(join(this.#dir, this._data.MAIN)).then(_isFileByStat); }
    catch { return false; }
  }

  async update(config: Partial<ParsedDiscloudConfigData>) {
    super.update(config);

    const content = this.#stringify(config);

    await writeFile(this.path, content, _enconding);
  }

  validate(): Promise<void>
  validate(doNotThrowIfInvalid: true): Promise<boolean>
  async validate(doNotThrowIfInvalid?: boolean): Promise<boolean | void> {
    if (doNotThrowIfInvalid) return super.validate(doNotThrowIfInvalid);

    FSDiscloudConfig.validade(this._data);
    if (!await this.existsMain()) throw new MissingMainError();
  }

  async watch() {
    if (await this.exists())
      this._watcher ??= watch(this.path, _watchOptions)
        .on(_change, () => this.#onChange())
        .on(_close, () => this.dispose());

    return this;
  }

  async #onChange() {
    if (await this.exists())
      this.data = await this.#readFile<ParsedDiscloudConfigData>();
  }

  #parse<T>(s: string): T {
    if (typeof s !== "string") return {} as T;

    return this.#parser.parse(s);
  }

  async #readFile<T>() {
    const buffer = await _readFirstFileChunk(this.path);
    return this.#parse<T>(buffer.toString(_enconding));
  }

  #stringify(obj: unknown): string {
    return this.#parser.stringify(obj);
  }

  dispose() {
    this[Symbol.dispose]();
  }

  [Symbol.dispose]() {
    if (this._watcher) {
      this._watcher.removeAllListeners().close();
      delete this._watcher;
    }

    this.#repository.clear();
  }
}
