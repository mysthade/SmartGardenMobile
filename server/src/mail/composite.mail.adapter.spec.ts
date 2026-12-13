import type { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env.validation';
import { CompositeMailAdapter, parseFromAddress } from './composite.mail.adapter';
import type { SmtpMailAdapter } from './smtp.mail.adapter';

function createConfigMock(values: Partial<AppEnv>): ConfigService<AppEnv, true> {
  return {
    get: (key: keyof AppEnv) => {
      if (key === 'EMAIL_FROM') return values.EMAIL_FROM ?? 'Smart Garden <garden@example.com>';
      if (key === 'BREVO_API_KEY') return values.BREVO_API_KEY ?? '';
      if (key === 'RESEND_API_KEY') return values.RESEND_API_KEY ?? '';
      return undefined as never;
    },
  } as unknown as ConfigService<AppEnv, true>;
}

describe('CompositeMailAdapter', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('parses formatted and plain sender addresses', () => {
    expect(parseFromAddress('Smart Garden <garden@example.com>')).toEqual({
      name: 'Smart Garden',
      email: 'garden@example.com',
    });
    expect(parseFromAddress('"My Garden" <my@example.com>')).toEqual({
      name: 'My Garden',
      email: 'my@example.com',
    });
    expect(parseFromAddress('plain@example.com')).toEqual({
      name: 'Smart Garden',
      email: 'plain@example.com',
    });
  });

  it('sends via Brevo HTTPS API when BREVO_API_KEY is configured', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created',
      text: jest.fn().mockResolvedValue('{"messageId":"123"}'),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const smtp = { send: jest.fn() } as unknown as SmtpMailAdapter;
    const adapter = new CompositeMailAdapter(
      createConfigMock({ BREVO_API_KEY: 'xkeysib-test-key' }),
      smtp,
    );

    await adapter.send({
      to: 'user@example.com',
      subject: 'Test Subject',
      text: 'Code A7K9M2',
      html: '<p>Code A7K9M2</p>',
    });

    expect(smtp.send).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.brevo.com/v3/smtp/email',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'api-key': 'xkeysib-test-key' }),
      }),
    );
  });

  it('throws descriptive error when Brevo returns HTTP failure', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: jest.fn().mockResolvedValue('{"message":"Invalid api key"}'),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const smtp = { send: jest.fn() } as unknown as SmtpMailAdapter;
    const adapter = new CompositeMailAdapter(
      createConfigMock({ BREVO_API_KEY: 'bad-key' }),
      smtp,
    );

    await expect(
      adapter.send({
        to: 'user@example.com',
        subject: 'Sub',
        text: 'Txt',
        html: '<p>Html</p>',
      }),
    ).rejects.toThrow(/Brevo API error 401/i);
  });

  it('sends via Resend HTTPS API when only RESEND_API_KEY is configured', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: jest.fn().mockResolvedValue('{"id":"re_1"}'),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const smtp = { send: jest.fn() } as unknown as SmtpMailAdapter;
    const adapter = new CompositeMailAdapter(
      createConfigMock({ RESEND_API_KEY: 're_test_key' }),
      smtp,
    );

    await adapter.send({
      to: 'user@example.com',
      subject: 'Sub',
      text: 'Txt',
      html: '<p>Html</p>',
    });

    expect(smtp.send).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer re_test_key' }),
      }),
    );
  });

  it('falls back to SMTP when neither Brevo nor Resend key is set', async () => {
    const smtp = { send: jest.fn().mockResolvedValue(undefined) } as unknown as SmtpMailAdapter;
    const adapter = new CompositeMailAdapter(createConfigMock({}), smtp);

    const msg = {
      to: 'user@example.com',
      subject: 'Sub',
      text: 'Txt',
      html: '<p>Html</p>',
    };
    await adapter.send(msg);

    expect(smtp.send).toHaveBeenCalledWith(msg);
  });
});

