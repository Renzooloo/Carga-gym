import nodemailer from 'nodemailer';

const SITE_URL = 'https://cargagym.vercel.app';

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
              <div style="font-size:13px;letter-spacing:6px;text-transform:uppercase;color:${amarillo};font-weight:700;">CARGA</div>
              <div style="margin-top:14px;height:3px;width:44px;background-color:${amarillo};margin-left:auto;margin-right:auto;"></div>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:44px 40px 36px 40px;">
              <p style="margin:0 0 18px 0;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:${muted};font-weight:600;">Bienvenido${saludo ? `, ${escapeHtml(saludo)}` : ''}</p>
              <h1 style="margin:0 0 20px 0;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:${tinta};text-transform:uppercase;">Tu rutina est&aacute; lista</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:${tinta};">
                ${saludo ? `${escapeHtml(saludo)}, gracias` : 'Gracias'} por usar <strong>CARGA</strong>. Ya pod&eacute;s armar, guardar y seguir tu rutina de entrenamiento desde cualquier dispositivo.
              </p>
              <p style="margin:0 0 32px 0;font-size:15px;line-height:1.65;color:${tinta};">
                Sin vueltas: eleg&iacute;s tus ejercicios, registr&aacute;s tus series y el progreso queda siempre a mano.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px 0;">
                <tr>
                  <td style="background-color:${pino};">
                    <a href="${SITE_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:15px 34px;font-size:13px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${amarillo};text-decoration:none;">
                      Entrar a CARGA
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
    `BIENVENIDO A CARGA${saludo ? `, ${saludo.toUpperCase()}` : ''}`,
    '',
    `${saludo ? `${saludo}, gracias` : 'Gracias'} por usar CARGA. Ya podés armar, guardar y seguir tu rutina de entrenamiento desde cualquier dispositivo.`,
    '',
    'Sin vueltas: elegís tus ejercicios, registrás tus series y el progreso queda siempre a mano.',
    '',
    `Entrá a CARGA: ${SITE_URL}`,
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
