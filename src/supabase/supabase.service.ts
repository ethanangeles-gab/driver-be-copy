import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const PING_TIMEOUT_MS = 3_000;

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private adminClient: SupabaseClient | null = null;
  private authClient: SupabaseClient | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    const url = this.configService.get<string>('SUPABASE_URL');
    const anonKey = this.configService.get<string>('SUPABASE_ANON_KEY');
    const serviceRoleKey = this.configService.get<string>(
      'SUPABASE_SERVICE_ROLE_KEY',
    );

    if (!url || !serviceRoleKey) {
      this.logger.warn(
        'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set. ' +
          'Admin Supabase client will not be available.',
      );
    } else {
      this.adminClient = createClient(url, serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
    }

    if (!url || !anonKey) {
      this.logger.warn(
        'SUPABASE_URL or SUPABASE_ANON_KEY is not set. ' +
          'Public Supabase auth client will not be available.',
      );
      return;
    }

    this.authClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  getClient(): SupabaseClient | null {
    return this.adminClient;
  }

  getAdminClient(): SupabaseClient | null {
    return this.adminClient;
  }

  getAuthClient(): SupabaseClient | null {
    return this.authClient;
  }

  async ping(): Promise<boolean> {
    if (this.adminClient === null) {
      return false;
    }

    const attempt = async (): Promise<boolean> => {
      try {
        const { error } = await (
          this.adminClient as SupabaseClient
        ).auth.admin.listUsers({
          page: 1,
          perPage: 1,
        });
        return error === null;
      } catch {
        return false;
      }
    };

    let timerId: ReturnType<typeof setTimeout>;
    const timeout = new Promise<boolean>((resolve) => {
      timerId = setTimeout(() => resolve(false), PING_TIMEOUT_MS);
    });

    return Promise.race([attempt(), timeout]).finally(() => {
      clearTimeout(timerId);
    });
  }
}
