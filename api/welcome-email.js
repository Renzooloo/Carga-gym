import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

const SITE_URL = 'https://cargagym.vercel.app';
const LOGO_URL = `${SITE_URL}/pwa-512x512.png`;

const COLORS = {
  pino: '#18221D',
  amarillo: '#F2C94C',
  tiza: '#F5F2EB',
  tinta: '#18221D',
  muted: '#6B7268',
  border: '#E2DED2',
};

const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 80;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanName(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

function isValidEmail(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(value)
  );
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function firstName(name) {
  const clean = cleanName(name);
  if (!clean) return '';
  return clean.split(/\s+/)[0].slice(0, 40);
}

function buildHtml(saludo) {
  const { pino, amarillo, tiza, tinta, muted, border } = COLORS;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Bienvenido a CARGA</title>
</head>
<body style="margin:0;padding:0;background-color:${tiza};font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:${tinta};-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${tiza};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid ${border};">
          <!-- Header -->
          <tr>
            <td style="background-color:${pino};padding:36px 40px;text-align:center;">
              <img src="${LOGO_URL}" width="44" height="44" alt="CARGA" style="display:block;margin:0 auto 14px auto;border:0;outline:none;text-decoration:none;" />
              <div style="font-size:14px;letter-spacing:6px;text-transform:uppercase;color:${tiza};font-weight:800;">CARGA</div>
              <div style="margin-top:14px;height:3px;width:44px;background-color:${amarillo};margin-left:auto;margin-right:auto;"></div>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:44px 40px 36px 40px;">
              <h1 style="margin:0 0 20px 0;font-size:26px;line-height:1.25;font-weight:800;letter-spacing:-0.5px;color:${tinta};text-transform:uppercase;">${saludo ? `Hola, ${escapeHtml(saludo)}` : 'Hola'}</h1>
              <p style="margin:0 0 26px 0;font-size:15px;line-height:1.65;color:${tinta};">
                Gracias por elegir <strong>CARGA</strong> para llevar el control de tus entrenamientos. Desde hoy ten&eacute;s todo a mano:
              </p>
              <ul style="margin:0 0 30px 0;padding:0;list-style:none;">
                <li style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:${tinta};">
                  <span style="color:${pino};font-weight:800;">&#9656;</span>&nbsp; Import&aacute; tu rutina con IA en segundos.
                </li>
                <li style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:${tinta};">
                  <span style="color:${pino};font-weight:800;">&#9656;</span>&nbsp; Registr&aacute; los pesos de cada serie.
                </li>
                <li style="margin:0;font-size:15px;line-height:1.6;color:${tinta};">
                  <span style="color:${pino};font-weight:800;">&#9656;</span>&nbsp; Cronometr&aacute; descansos y cardio.
                </li>
              </ul>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px 0;">
                <tr>
                  <td style="background-color:${amarillo};">
                    <a href="${SITE_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:15px 34px;font-size:13px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:${pino};text-decoration:none;">
                      Abrir CARGA
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0 0;font-size:12px;line-height:1.6;color:${muted};">
                Si el bot&oacute;n no funciona, copi&aacute; este enlace:<br />
                <a href="${SITE_URL}" target="_blank" rel="noopener noreferrer" style="color:${pino};text-decoration:underline;">${SITE_URL}</a>
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:${tiza};border-top:1px solid ${border};padding:24px 40px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${muted};">
                CARGA &mdash; Entren&aacute; con prop&oacute;sito
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildText(saludo) {
  return [
    `HOLA${saludo ? `, ${saludo.toUpperCase()}` : ''}`,
    '',
    'Gracias por elegir CARGA para llevar el control de tus entrenamientos. Desde hoy tenés todo a mano:',
    '',
    '- Importá tu rutina con IA en segundos.',
    '- Registrá los pesos de cada serie.',
    '- Cronometrá descansos y cardio.',
    '',
    `Abrir CARGA: ${SITE_URL}`,
    '',
    'CARGA — Entrená con propósito',
  ].join('\n');
}

function userDisplayName(user) {
  return (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    ''
  );
}

async function verifySupabaseToken(token) {
  const url = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !url || !anonKey) return null;

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error) {
    console.error('welcome-email: token de Supabase inválido:', error.message);
    return null;
  }
  return data?.user ?? null;
}

const WELCOME_EMAIL_ENABLED = false;

export default async function handler(req, res) {
  if (!WELCOME_EMAIL_ENABLED) {
    return res.status(200).json({ ok: true, disabled: true });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const body = parseBody(req.body);
  const authHeader = String(req.headers.authorization ?? '');
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const secret = req.headers['x-webhook-secret'];
  const hasValidSecret = Boolean(
    process.env.WEBHOOK_SECRET && secret === process.env.WEBHOOK_SECRET,
  );

  let email = '';
  let name = '';

  if (bearerToken) {
    const user = await verifySupabaseToken(bearerToken);
    if (user?.email) {
      email = String(user.email).trim().slice(0, MAX_EMAIL_LENGTH + 1);
      name = cleanName(userDisplayName(user));
    }
  }

  // El webhook manual sigue funcionando con el secreto y los datos del body.
  if (!email && hasValidSecret) {
    email = typeof body.email === 'string' ? body.email.trim().slice(0, MAX_EMAIL_LENGTH + 1) : '';
    name = cleanName(body.name);
  }

  if (!email) {
    const missingEnv = [];
    if (!process.env.VITE_SUPABASE_URL) missingEnv.push('VITE_SUPABASE_URL');
    if (!process.env.VITE_SUPABASE_ANON_KEY) missingEnv.push('VITE_SUPABASE_ANON_KEY');
    if (!process.env.SMTP_USER) missingEnv.push('SMTP_USER');
    if (!process.env.SMTP_PASS) missingEnv.push('SMTP_PASS');
    if (missingEnv.length) {
      console.error(
        'welcome-email: faltan variables de entorno:',
        missingEnv.join(', '),
      );
    }
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!isValidEmail(email)) {
    console.error('welcome-email: email con formato inválido');
    return res.status(400).json({ error: 'Email inválido' });
  }

  const saludo = firstName(name);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  console.log('welcome-email: enviando bienvenida', {
    to: email,
    name: saludo || '(sin nombre)',
    auth: bearerToken ? 'bearer' : 'webhook-secret',
    smtpUserConfigured: Boolean(process.env.SMTP_USER),
    smtpPassConfigured: Boolean(process.env.SMTP_PASS),
  });

  try {
    const info = await transporter.sendMail({
      from: `"CARGA" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'Bienvenido a CARGA — Tu rutina lista para entrenar',
      text: buildText(saludo),
      html: buildHtml(saludo),
    });

    console.log('welcome-email: enviado', {
      to: email,
      messageId: info?.messageId,
      response: info?.response,
    });

    return res.status(200).json({ ok: true });
  } catch (error) {
    // El detalle queda solo en el servidor: nunca se envía al cliente.
    console.error('welcome-email: falló el envío con nodemailer', {
      to: email,
      message: error?.message,
      code: error?.code,
      command: error?.command,
      response: error?.response,
      stack: error?.stack,
    });
    return res.status(500).json({ error: 'No se pudo enviar el correo' });
  }
}
