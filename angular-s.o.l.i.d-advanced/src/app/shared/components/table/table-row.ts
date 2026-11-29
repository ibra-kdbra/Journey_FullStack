/** One record shown by the table: column name -> cell value. */
export type TableRow = Record<string, unknown>;

/** Decides whether a row passes the serialised filter held by the data source. */
export type RowPredicate = (row: TableRow, filter: string) => boolean;
