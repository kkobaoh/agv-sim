import type { LogReader } from "../logReader";
import { readLine } from "../readLine";
import { simulatorReader } from "./simulatorReader";

/** 使える読み取り役。書式を足すときは、ここに並べる */
export const LOG_READERS: LogReader[] = [simulatorReader];

/** 書式を見分けるのに試す行数 */
const SAMPLE_LINES = 50;

/** ログの最初のほうを試しに読み、いちばん多くの行を読めた読み取り役を選ぶ。同じなら先に並べたもの */
export function chooseReader(lines: string[], readers = LOG_READERS): LogReader {
  const sample = lines.slice(0, SAMPLE_LINES);
  const readableCount = (reader: LogReader) => sample.filter((line) => readLine(line, 0, reader).entry).length;
  const counts = readers.map(readableCount);
  return readers[counts.indexOf(Math.max(...counts))]!;
}
