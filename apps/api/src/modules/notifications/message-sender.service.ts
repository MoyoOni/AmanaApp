import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { firstValueFrom } from 'rxjs';
import { z } from 'zod';

import { webAppUrl } from '../../common/web-app-url';
import { PrismaService } from '../../db/prisma.service';
import { payloadSchema } from './payload';

const BATCH_SIZE = 100;
// Waits 5, 10, 20, 40 and 80 minutes between tries
const MAX_ATTEMPTS = 6;
const FIRST_WAIT_MS = 5 * 60 * 1000;

const termiiReplySchema = z.object({ code: z.literal('ok') });

interface Email {
  to: string;
  subject: string;
  text: string;
  // Resend sends two emails with the same key only once
  key: string;
}

@Injectable()
export class MessageSender {
  private readonly logger = new Logger(MessageSender.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly http: HttpService,
  ) {}

  canSendEmail() {
    return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  }

  canSendSms() {
    return Boolean(process.env.TERMII_API_KEY && process.env.TERMII_BASE_URL && process.env.TERMII_SENDER_ID);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async sendPending() {
    const due = await this.prisma.notification.findMany({
      where: {
        channel: { in: [NotificationChannel.EMAIL, NotificationChannel.SMS] },
        status: NotificationStatus.PENDING,
        sendAfter: { lte: new Date() },
      },
      include: { user: { select: { email: true, phone: true } } },
      orderBy: { createdAt: 'asc' },
      take: BATCH_SIZE,
    });

    for (const { id, channel, payload, attempts, user } of due) {
      // Claimed first, so that another copy of the API cannot send it too
      const claimed = await this.prisma.notification.updateMany({
        where: { id, status: NotificationStatus.PENDING, attempts },
        data: { attempts: attempts + 1, sendAfter: new Date(Date.now() + FIRST_WAIT_MS * 2 ** attempts) },
      });
      if (claimed.count === 0) continue;

      try {
        const { title, body, href } = payloadSchema.parse(payload);
        if (channel === NotificationChannel.EMAIL) {
          await this.sendEmail({ to: user.email, subject: title, text: `Hello,\n\n${title}. ${body}\n\n${webAppUrl()}${href}\n\nAmana`, key: id });
        } else {
          await this.sendSms(user.phone, `Amana: ${title}. ${body}`);
        }
        await this.prisma.notification.update({ where: { id }, data: { status: NotificationStatus.SENT, sentAt: new Date() } });
      } catch (error) {
        const isLastTry = attempts + 1 >= MAX_ATTEMPTS;
        if (isLastTry) await this.prisma.notification.update({ where: { id }, data: { status: NotificationStatus.FAILED } });
        // Only the reason: the full error holds the key and the person's address
        const reason = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`${channel} ${id} was not sent${isLastTry ? ', and will not be tried again' : ''}: ${reason}`);
      }
    }
  }

  async sendEmail({ to, subject, text, key }: Email) {
    await firstValueFrom(
      this.http.request({
        method: 'POST',
        url: 'https://api.resend.com/emails',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'User-Agent': 'amana-api/1.0', 'Idempotency-Key': key },
        data: { from: process.env.EMAIL_FROM, to, subject, text },
      }),
    );
  }

  private async sendSms(phone: string, sms: string) {
    const reply = await firstValueFrom(
      this.http.request<unknown>({
        method: 'POST',
        // Each Termii account has its own address
        url: `${process.env.TERMII_BASE_URL?.replace(/\/$/, '')}/api/sms/send`,
        data: {
          api_key: process.env.TERMII_API_KEY,
          to: phone.replace(/^\+/, ''),
          from: process.env.TERMII_SENDER_ID,
          sms,
          type: 'plain',
          // The only route that reaches numbers on the Do Not Disturb list
          channel: 'dnd',
        },
      }),
    );
    termiiReplySchema.parse(reply.data);
  }
}
