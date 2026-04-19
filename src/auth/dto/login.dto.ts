import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  emailOrMobile!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
