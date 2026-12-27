import { ConfigService } from '@nestjs/config';
import { ResendEmailProvider } from './resend-email.provider';

describe('ResendEmailProvider', () => {
  const config = new ConfigService({
    RESEND_API_KEY: 're_test_key',
    EMAIL_SENDER: 'NextGen Digital Hub <no-reply@example.com>',
  });
  let provider: ResendEmailProvider;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    provider = new ResendEmailProvider(config);
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends email using the configured Resend sender and API key', async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));

    await provider.send({
      to: 'learner@example.com',
      subject: 'Verify your email',
      html: '<p>Verify</p>',
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer re_test_key',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'NextGen Digital Hub <no-reply@example.com>',
          to: ['learner@example.com'],
          subject: 'Verify your email',
          html: '<p>Verify</p>',
        }),
      }),
    );
  });

  it('surfaces Resend API delivery errors', async () => {
    fetchSpy.mockResolvedValue(new Response('Invalid API key', { status: 401 }));

    await expect(
      provider.send({ to: 'learner@example.com', subject: 'Test', html: '<p>Test</p>' }),
    ).rejects.toThrow('Resend email delivery failed (HTTP 401)');
  });
});
