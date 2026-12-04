import { Component, DestroyRef, inject, Input, OnInit } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { MatTableDataSource } from "@angular/material/table";
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from "@angular/forms";
import { IFilterValue, IItemForm } from "./table-filter.interface";
import { TableRow } from "../table/table-row";
import { MatFormField, MatLabel, MatInput } from "@angular/material/input";
import { MatSelect, MatOption } from "@angular/material/select";
import { TitleCasePipe } from "@angular/common";

@Component({
  selector: "app-table-filter",
  templateUrl: "./table-filter.component.html",
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
    TitleCasePipe,
  ],
})
export class TableFilterComponent implements OnInit {
  @Input()
  matTableDataSource!: MatTableDataSource<TableRow>;
  @Input() items: IItemForm[] = [];
  @Input() classes = "";
  public formGroup!: FormGroup;
  private readonly _formBuilder = inject(FormBuilder);
  private readonly _destroyRef = inject(DestroyRef);

  ngOnInit() {
    this.buildFormGroup();

    this.formGroup.valueChanges
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe(() => this.applyFilter());
  }

  public buildFormGroup(): void {
    this.formGroup = this._formBuilder.group(
      this.items.reduce((acc: Record<string, string[]>, item: IItemForm) => {
        acc[item.name] = [""];
        return acc;
      }, {}),
    );
  }

  public applyFilter(): void {
    const filters: IFilterValue[] = Object.keys(this.formGroup.value).map(
      (key: string) => {
        return {
          name: key,
          value: this.formGroup.value[key],
          columns:
            this.items.find((item: IItemForm) => item.name === key)?.columns ??
            [],
        };
      },
    );
    this.matTableDataSource.filter = JSON.stringify(filters);
  }
}
