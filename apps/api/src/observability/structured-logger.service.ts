import { Injectable, type LoggerService } from '@nestjs/common';

import { currentRequestId } from './request-context';
import { redact } from './redact';

type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

const STREAM: Record<LogLevel, 'stdout' | 'stderr'> = {
  debug: 'stdout',
  info: 'stdout',
  warn: 'stderr',
  error: 'stderr',
  fatal: 'stderr',
};

const DEFAULT_CONTEXT = 'Application';

/**
 * Journalise une ligne JSON par événement, exploitable par un collecteur
 * (Loki, Datadog, CloudWatch…). Aucun secret ni donnée personnelle : les
 * métadonnées passent toutes par `redact`.
 */
@Injectable()
export class StructuredLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, stack?: string, context?: string): void {
    this.write('error', message, context, stack);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  /** Ligne structurée avec champs additionnels (statut HTTP, durée, alerte…). */
  event(level: LogLevel, event: string, fields: Record<string, unknown> = {}): void {
    this.write(level, event, DEFAULT_CONTEXT, undefined, fields);
  }

  private write(
    level: LogLevel,
    message: unknown,
    context?: string,
    stack?: string,
    fields: Record<string, unknown> = {},
  ): void {
    const text = typeof message === 'string' ? message : this.describe(message);
    const line = {
      timestamp: new Date().toISOString(),
      level,
      context: context ?? DEFAULT_CONTEXT,
      message: text,
      requestId: currentRequestId(),
      pid: process.pid,
      env: process.env.NODE_ENV ?? 'development',
      ...(stack ? { stack } : {}),
      ...(redact(fields) as Record<string, unknown>),
    };
    const serialized = safeStringify(line);
    const target = STREAM[level];
    if (target === 'stderr') {
      process.stderr.write(`${serialized}\n`);
    } else {
      process.stdout.write(`${serialized}\n`);
    }
  }

  private describe(value: unknown): string {
    if (value instanceof Error) {
      return value.message;
    }
    if (typeof value === 'object' && value !== null) {
      return safeStringify(redact(value));
    }
    return String(value);
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return JSON.stringify({ level: 'error', message: 'événement de log non sérialisable' });
  }
}
