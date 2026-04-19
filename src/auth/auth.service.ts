import {
  BadGatewayException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { User } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service.js';
import type { AuthResponse, AuthResponseUser } from './auth.types.js';
import {
  isEmailLike,
  normalizeEmail,
  normalizeMobileToE164,
} from './auth.utils.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { SignupDto } from './dto/signup.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
  ) {}

  async signup(input: SignupDto): Promise<AuthResponse> {
    const adminClient = this.supabaseService.getAdminClient();

    if (adminClient === null) {
      throw new ServiceUnavailableException(
        'Supabase admin client is not configured.',
      );
    }

    const email = normalizeEmail(input.email);
    const phone = normalizeMobileToE164(input.mobile);

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      phone,
      password: input.password,
      email_confirm: true,
      phone_confirm: true,
      app_metadata: {
        role: input.role,
      },
      user_metadata: {
        fullName: input.fullName.trim(),
        dob: input.dob.trim(),
        mobile: phone,
        street: input.street.trim(),
        city: input.city.trim(),
        province: input.province.trim(),
      },
    });

    if (error !== null) {
      throw this.mapSupabaseError(error.message, 'signup');
    }

    if (!data.user) {
      throw new BadGatewayException('Supabase did not return a created user.');
    }

    return {
      message: 'Signup successful.',
      user: this.mapUser(data.user),
    };
  }

  async login(input: LoginDto): Promise<AuthResponse> {
    const authClient = this.supabaseService.getAuthClient();

    if (authClient === null) {
      throw new ServiceUnavailableException(
        'Supabase auth client is not configured.',
      );
    }

    const identifier = input.emailOrMobile.trim();
    const credentials = isEmailLike(identifier)
      ? { email: normalizeEmail(identifier), password: input.password }
      : {
          phone: normalizeMobileToE164(identifier),
          password: input.password,
        };

    const { data, error } =
      await authClient.auth.signInWithPassword(credentials);

    if (error !== null || data.user === null) {
      throw new UnauthorizedException('Invalid email/mobile or password.');
    }

    return {
      message: 'Login successful.',
      user: this.mapUser(data.user),
    };
  }

  async forgotPassword(input: ForgotPasswordDto): Promise<{ message: string }> {
    const authClient = this.supabaseService.getAuthClient();

    if (authClient === null) {
      throw new ServiceUnavailableException(
        'Supabase auth client is not configured.',
      );
    }

    const redirectTo = this.configService.get<string>(
      'SUPABASE_PASSWORD_RESET_REDIRECT_URL',
    );

    const { error } = await authClient.auth.resetPasswordForEmail(
      normalizeEmail(input.email),
      redirectTo ? { redirectTo } : undefined,
    );

    if (error !== null) {
      throw this.mapSupabaseError(error.message, 'forgot-password');
    }

    return {
      message: 'Password reset link sent.',
    };
  }

  private mapUser(user: User): AuthResponseUser {
    return {
      id: user.id,
      email: user.email ?? '',
      fullName: this.readString(user.user_metadata, 'fullName'),
      role:
        this.readString(user.app_metadata, 'role') ||
        this.readString(user.user_metadata, 'role') ||
        'parcel_sender',
    };
  }

  private readString(
    source: Record<string, unknown> | undefined,
    key: string,
  ): string {
    const value = source?.[key];
    return typeof value === 'string' ? value : '';
  }

  private mapSupabaseError(message: string, action: string): Error {
    const normalized = message.toLowerCase();

    if (
      normalized.includes('already been registered') ||
      normalized.includes('already registered') ||
      normalized.includes('already exists') ||
      normalized.includes('duplicate')
    ) {
      return new ConflictException('Account already exists.');
    }

    if (action === 'signup') {
      return new BadGatewayException('Unable to create Supabase account.');
    }

    if (action === 'forgot-password') {
      return new BadGatewayException('Unable to send password reset link.');
    }

    return new BadGatewayException('Supabase request failed.');
  }
}
