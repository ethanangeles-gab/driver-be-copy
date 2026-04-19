import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { AuthResponse } from './auth.types.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { SignupDto } from './dto/signup.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  signup(@Body() input: SignupDto): Promise<AuthResponse> {
    return this.authService.signup(input);
  }

  @Post('login')
  login(@Body() input: LoginDto): Promise<AuthResponse> {
    return this.authService.login(input);
  }

  @Post('forgot-password')
  forgotPassword(
    @Body() input: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    return this.authService.forgotPassword(input);
  }
}
