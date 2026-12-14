// Types for the copied tasteskill charts.js, which attaches itself to window.Charts.
export {};

interface LineSeries { name: string; values: (number | null)[]; colour?: string }
interface LineOptions {
  labels: string[];
  series: LineSeries[];
  format?: (v: number) => string;
  tickFormat?: (v: number) => string;
  height?: number;
  min?: number;
  max?: number;
  endLabel?: boolean;
  xAt?: number[];
}

declare global {
  interface Window {
    Charts: {
      line(el: HTMLElement, opts: LineOptions): { legend?: HTMLElement } | void;
      fmt: {
        int: (v: number) => string;
        compact: (v: number) => string;
        signed: (f?: (v: number) => string) => (v: number) => string;
      };
    };
  }
}
