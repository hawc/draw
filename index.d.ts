declare namespace NodeJS {
  export interface Process {
    client: boolean;
    server: boolean;
  }
}

declare module 'colormap/colorScale' {
  type RGB = [number, number, number];
  type RGBA = [number, number, number, number];

  interface ColorStop {
    index: number;
    rgb: RGB | RGBA;
  }

  const data: Record<string, ColorStop>;
  export = data;
}
