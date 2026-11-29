export interface IItemForm {
  type: string;
  name: string;
  columns: string[];
  placeholder: string;
  label?: string;
  classes?: string;
  multiple?: boolean;
  search?: boolean;
  searchPlaceholder?: string;
  itemValue?: ITemValue[];
}


export interface ITemValue {
  type: string;
  value: string;
  label: string;
}

/** What TableFilterComponent serialises (as JSON) into the data source filter. */
export interface IFilterValue {
  name: string;
  value: string;
  columns: string[];
}
