interface BetonObject {
  file: string;
  object: any;
}

export interface BetonObjects {
  [key: string]: BetonObject[][];
}

export type RowType = 'basement' | 'roof' | 'rooms';
export type ObjectType = null | 0 | 1 | 2 | 3 | 4 | 5;
