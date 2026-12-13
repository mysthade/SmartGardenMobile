import { Module } from '@nestjs/common';
import { MAIL_ADAPTER } from './mail.types';
import { CompositeMailAdapter } from './composite.mail.adapter';
import { MailService } from './mail.service';
import { SmtpMailAdapter } from './smtp.mail.adapter';

@Module({
  providers: [
    SmtpMailAdapter,
    CompositeMailAdapter,
    {
      provide: MAIL_ADAPTER,
      useExisting: CompositeMailAdapter,
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
