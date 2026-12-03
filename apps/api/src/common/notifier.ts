import { Injectable, Logger } from '@nestjs/common';

export interface OutboundMessage {
  channel: 'sms' | 'email';
  to: string;
  subject?: string;
  text: string;
}

/** Delivery of SMS and email. Real providers (spec INT-07) plug in behind this class. */
export abstract class Notifier {
  abstract send(message: OutboundMessage): Promise<void>;
}

/**
 * Development and test implementation: writes messages to the log and keeps the most
 * recent ones in memory. No message leaves the machine.
 */
@Injectable()
export class LogNotifier extends Notifier {
  private readonly logger = new Logger('Notifier');
  readonly outbox: OutboundMessage[] = [];

  async send(message: OutboundMessage): Promise<void> {
    this.outbox.push(message);
    if (this.outbox.length > 200) this.outbox.shift();
    this.logger.log(`[${message.channel}] to ${message.to}: ${message.text}`);
  }
}
