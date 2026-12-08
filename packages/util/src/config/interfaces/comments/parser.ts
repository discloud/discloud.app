export interface IDiscloudConfigDataParser {
  parse<T>(content: string): T
  stringify(obj: unknown): string
}
