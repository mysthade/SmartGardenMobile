export type VerifyEmailPageStatus = 'verified' | 'already_verified' | 'expired' | 'invalid';

export interface VerifyEmailPageResult {
  status: VerifyEmailPageStatus;
  email?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderVerifyEmailPage(result: VerifyEmailPageResult): string {
  const isSuccess = result.status === 'verified' || result.status === 'already_verified';
  const safeEmail = result.email ? escapeHtml(result.email) : '';

  const title =
    result.status === 'verified'
      ? 'Акаунт підтверджено!'
      : result.status === 'already_verified'
        ? 'Акаунт уже підтверджено!'
        : 'Посилання недійсне або застаріло';

  const message =
    result.status === 'verified'
      ? safeEmail
        ? `Пошту <strong>${safeEmail}</strong> успішно підтверджено. Тепер ви можете увійти у свій акаунт у додатку Smart Garden.`
        : 'Вашу пошту успішно підтверджено. Тепер ви можете увійти у свій акаунт у додатку Smart Garden.'
      : result.status === 'already_verified'
        ? safeEmail
          ? `Пошту <strong>${safeEmail}</strong> уже підтверджено раніше. Ви можете увійти у свій акаунт у додатку Smart Garden.`
          : 'Ви вже можете увійти у свій акаунт у додатку Smart Garden.'
        : 'Поверніться в додаток Smart Garden і надішліть лист підтвердження повторно.';

  const iconBg = isSuccess ? '#EAF6EE' : '#FEF2F2';
  const iconColor = isSuccess ? '#2F8F57' : '#C0392B';
  const iconSvg = isSuccess
    ? `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
    : `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;

  const buttonHtml = isSuccess
    ? `<a class="btn" href="smartgarden://login">Відкрити Smart Garden</a>
       <p class="note">Якщо ви підтвердили пошту з компʼютера, просто поверніться в додаток на телефоні та натисніть «Увійти».</p>`
    : `<a class="btn btn-secondary" href="smartgarden://login">Повернутися в Smart Garden</a>
       <p class="note">Відкрийте додаток на телефоні та натисніть «Надіслати лист підтвердження ще раз».</p>`;

  return `<!doctype html>
<html lang="uk">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — Smart Garden</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: linear-gradient(180deg, #EAF6EE 0%, #F6FAF6 60%);
      color: #16241B;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #D8E6DC;
      border-radius: 24px;
      box-shadow: 0 18px 48px rgba(27, 94, 56, 0.08);
      max-width: 440px;
      width: 100%;
      padding: 36px 28px 32px;
      text-align: center;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 14px;
      letter-spacing: 0.4px;
      color: #1B5E38;
      background: #EAF6EE;
      border: 1px solid #D8E6DC;
      border-radius: 999px;
      padding: 6px 14px;
      margin-bottom: 24px;
    }
    .icon {
      width: 72px;
      height: 72px;
      border-radius: 36px;
      background: ${iconBg};
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;
    }
    h1 {
      font-size: 24px;
      line-height: 1.25;
      font-weight: 800;
      color: #16241B;
      margin-bottom: 12px;
    }
    .msg {
      font-size: 15px;
      line-height: 1.55;
      color: #5A6B60;
      margin-bottom: 28px;
    }
    .msg strong {
      color: #16241B;
    }
    .btn {
      display: inline-block;
      width: 100%;
      background: #2F8F57;
      color: #FFFFFF;
      text-decoration: none;
      font-weight: 700;
      font-size: 16px;
      padding: 14px 20px;
      border-radius: 14px;
    }
    .btn-secondary {
      background: #1B5E38;
    }
    .note {
      margin-top: 16px;
      font-size: 13px;
      line-height: 1.5;
      color: #5A6B60;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">Smart Garden</div>
    <div class="icon">${iconSvg}</div>
    <h1>${escapeHtml(title)}</h1>
    <p class="msg">${message}</p>
    ${buttonHtml}
  </main>
</body>
</html>`;
}

