import {
  BadGatewayException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { SupabaseService } from '../supabase/supabase.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const signupInput = {
    role: 'driver',
    fullName: 'Juan Dela Cruz',
    dob: '01/01/2000',
    mobile: '9123456789',
    email: 'juan@example.com',
    street: '123 Mabini St',
    city: 'Quezon City',
    province: 'Metro Manila',
    password: 'Password1!',
  };

  async function createService(options?: {
    adminClient?: object | null;
    authClient?: object | null;
    resetRedirect?: string | undefined;
  }): Promise<AuthService> {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: SupabaseService,
          useValue: {
            getAdminClient: jest.fn(() => options?.adminClient ?? null),
            getAuthClient: jest.fn(() => options?.authClient ?? null),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'SUPABASE_PASSWORD_RESET_REDIRECT_URL'
                ? options?.resetRedirect
                : undefined,
            ),
          },
        },
      ],
    }).compile();

    return module.get<AuthService>(AuthService);
  }

  it('creates a Supabase auth user on signup', async () => {
    const createUser = jest.fn().mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'juan@example.com',
          app_metadata: { role: 'driver' },
          user_metadata: { fullName: 'Juan Dela Cruz' },
        },
      },
      error: null,
    });

    const service = await createService({
      adminClient: { auth: { admin: { createUser } } },
    });

    await expect(service.signup(signupInput)).resolves.toEqual({
      message: 'Signup successful.',
      user: {
        id: 'user-1',
        email: 'juan@example.com',
        fullName: 'Juan Dela Cruz',
        role: 'driver',
      },
    });

    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'juan@example.com',
        phone: '+639123456789',
        password: 'Password1!',
      }),
    );
  });

  it('throws conflict when Supabase reports a duplicate account', async () => {
    const createUser = jest.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'User already registered' },
    });

    const service = await createService({
      adminClient: { auth: { admin: { createUser } } },
    });

    await expect(service.signup(signupInput)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('logs in through Supabase auth with email credentials', async () => {
    const signInWithPassword = jest.fn().mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'juan@example.com',
          app_metadata: { role: 'operator' },
          user_metadata: { fullName: 'Juan Dela Cruz' },
        },
      },
      error: null,
    });

    const service = await createService({
      authClient: { auth: { signInWithPassword } },
    });

    await expect(
      service.login({
        emailOrMobile: ' JUAN@example.com ',
        password: 'Password1!',
      }),
    ).resolves.toEqual({
      message: 'Login successful.',
      user: {
        id: 'user-1',
        email: 'juan@example.com',
        fullName: 'Juan Dela Cruz',
        role: 'operator',
      },
    });

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'juan@example.com',
      password: 'Password1!',
    });
  });

  it('logs in through Supabase auth with mobile credentials', async () => {
    const signInWithPassword = jest.fn().mockResolvedValue({
      data: {
        user: {
          id: 'user-2',
          email: 'driver@example.com',
          app_metadata: { role: 'driver' },
          user_metadata: { fullName: 'Driver User' },
        },
      },
      error: null,
    });

    const service = await createService({
      authClient: { auth: { signInWithPassword } },
    });

    await service.login({
      emailOrMobile: '09123456789',
      password: 'Password1!',
    });

    expect(signInWithPassword).toHaveBeenCalledWith({
      phone: '+639123456789',
      password: 'Password1!',
    });
  });

  it('throws unauthorized when Supabase rejects login', async () => {
    const signInWithPassword = jest.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    });

    const service = await createService({
      authClient: { auth: { signInWithPassword } },
    });

    await expect(
      service.login({
        emailOrMobile: 'juan@example.com',
        password: 'wrong',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('sends forgot-password email with optional redirect', async () => {
    const resetPasswordForEmail = jest.fn().mockResolvedValue({ error: null });

    const service = await createService({
      authClient: { auth: { resetPasswordForEmail } },
      resetRedirect: 'pakiship://reset-password',
    });

    await expect(
      service.forgotPassword({ email: 'JUAN@example.com' }),
    ).resolves.toEqual({
      message: 'Password reset link sent.',
    });

    expect(resetPasswordForEmail).toHaveBeenCalledWith('juan@example.com', {
      redirectTo: 'pakiship://reset-password',
    });
  });

  it('throws service unavailable when the admin client is missing', async () => {
    const service = await createService();

    await expect(service.signup(signupInput)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('throws bad gateway when forgot password fails upstream', async () => {
    const resetPasswordForEmail = jest.fn().mockResolvedValue({
      error: { message: 'smtp unavailable' },
    });

    const service = await createService({
      authClient: { auth: { resetPasswordForEmail } },
    });

    await expect(
      service.forgotPassword({ email: 'juan@example.com' }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});
