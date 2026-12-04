import nodemailer from 'nodemailer';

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
  if (!name || typeof name !== 'string') return '';
  return name.trim().split(/\s+/)[0] || '';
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const secret = req.headers['x-webhook-secret'];
  if (!process.env.WEBHOOK_SECRET || secret !== process.env.WEBHOOK_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { email, name } = parseBody(req.body);

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'El campo email es obligatorio' });
  }

  const saludo = firstName(name);

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  try {
    await transporter.sendMail({
      from: `"CARGA" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'Bienvenido a CARGA — Tu rutina lista para entrenar',
      text: buildText(saludo),
      html: buildHtml(saludo),
    });

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('welcome-email error:', error);
    return res.status(500).json({ error: 'No se pudo enviar el correo' });
  }
}
