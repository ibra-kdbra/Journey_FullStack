import { Component, OnInit } from "@angular/core";
import {
  IFilterValue,
  IItemForm,
} from "./shared/components/table-filter/table-filter.interface";
import { TableRow } from "./shared/components/table/table-row";
import { TableComponent } from "./shared/components/table/table.component";
import { TableFilterComponent } from "./shared/components/table-filter/table-filter.component";
import { TableExportComponent } from "./shared/components/table-export/table-export.component";

@Component({
  selector: "app-root",
  templateUrl: "./app.component.html",
  styleUrls: ["./app.component.scss"],
  imports: [TableComponent, TableFilterComponent, TableExportComponent],
})
export class AppComponent implements OnInit {
  title = "app";
  public dataSource: TableRow[] = [];
  public itemsForm: IItemForm[] = [
    {
      name: "search",
      columns: ["name", "email"],
      type: "input",
      placeholder: "Busca por name o email",
      label: "Search",
      classes: "w-full",
    },
    {
      name: "age",
      columns: ["age"],
      type: "select",
      placeholder: "Selecciona una edad",
      label: "Age",
      classes: "w-full",
      itemValue: [
        {
          value: "",
          label: "Clean",
          type: "string",
        },

        {
          value: "20",
          label: "20",
          type: "number",
        },
        {
          value: "40",
          label: "40",
          type: "number",
        },
        {
          value: "23",
          label: "23",
          type: "number",
        },
      ],
    },
    {
      name: "status",
      columns: ["status"],
      type: "select",
      placeholder: "Selecciona un estado",
      label: "Status",
      classes: "w-full",
      itemValue: [
        {
          value: "",
          label: "Clean",
          type: "string",
        },
        {
          value: "active",
          label: "Active",
          type: "string",
        },
        {
          value: "disabled",
          label: "Disabled",
          type: "string",
        },
        {
          value: "inactive",
          label: "Inactive",
          type: "string",
        },
      ],
    },
  ];

  constructor() {
    // Three rounds of the same sample people, with reserved example.com addresses.
    const people: TableRow[] = [
      { name: "John", age: 20, email: "john@example.com", status: "active" },
      { name: "Pedro", age: 40, email: "pedro@example.com", status: "active" },
      { name: "Juan", age: 40, email: "juan@example.com", status: "disabled" },
    ];
    this.dataSource = Array.from({ length: 3 }, () =>
      people.map((p) => ({ ...p })),
    ).flat();
  }

  ngOnInit(): void {
    setTimeout(() => {
      // Reassign (don't mutate) so every <app-table [data]> sees the change.
      this.dataSource = [
        ...this.dataSource,
        {
          name: "Gonzalo",
          age: 23,
          email: "gonzalo@example.com",
          status: "inactive",
        },
      ];
    }, 1000);
  }

  /**
   * Row predicate for the filter forms. `filter` is the JSON written by
   * TableFilterComponent.applyFilter: the "search" entry matches when any of
   * its columns contains the text, every other entry when all of its columns
   * equal the value. An empty value always matches.
   */
  public predicate(item: TableRow, filter: string): boolean {
    const filters: IFilterValue[] = JSON.parse(filter);
    return filters.every((f: IFilterValue) => {
      if (!f.value) {
        return true;
      }
      const wanted = String(f.value).toLowerCase();
      const cell = (column: string) => String(item[column]).toLowerCase();
      return f.name === "search"
        ? f.columns.some((column: string) => cell(column).includes(wanted))
        : f.columns.every((column: string) => cell(column) === wanted);
    });
  }
}
