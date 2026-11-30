import { IsInt, Min } from 'class-validator';

export class SubmitOrderDto {
  @IsInt()
  @Min(1)
  productId!: number;
}
