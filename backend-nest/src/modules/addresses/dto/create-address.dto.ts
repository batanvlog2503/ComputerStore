import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

// POST /address/add, PUT /address/update/:id
export class CreateAddressDto {
  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(100)
  receiver_name: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(20)
  phone: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(100)
  province: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(100)
  district: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(100)
  ward: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(255)
  detail: string;

  @IsOptional()
  @IsBoolean()
  is_default?: boolean;
}
