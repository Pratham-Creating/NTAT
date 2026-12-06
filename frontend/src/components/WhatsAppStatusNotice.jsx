import { AlertTriangle, CheckCircle2, MessageCircle } from 'lucide-react';

export default function WhatsAppStatusNotice({ whatsapp }) {
  if (!whatsapp) return null;

  const customerSent = Boolean(whatsapp.customer?.sent);
  const adminSent = Boolean(whatsapp.admin?.sent);
  const bothSent = customerSent && adminSent;

  if (bothSent) {
    return (
      <div
        style={{
          background: '#ecfdf3',
          border: '1px solid #9be3be',
          borderRadius: 'var(--radius-md)',
          padding: 12,
          margin: '12px 0',
          textAlign: 'left',
          fontSize: '0.84rem',
          color: '#14532d',
          display: 'flex',
          gap: 10,
          alignItems: 'flex-start',
        }}
      >
        <CheckCircle2 size={18} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 2 }} />
        <div>
          <div style={{ fontWeight: 600 }}>WhatsApp Notifications Sent</div>
          <div style={{ marginTop: 2 }}>
            Confirmation sent to your WhatsApp ({whatsapp.customer?.recipient || 'your number'}) and enquiry alert sent to our admin team.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background: 'var(--tin-soft)',
        border: '1px solid rgba(196, 116, 18, 0.45)',
        borderRadius: 'var(--radius-md)',
        padding: 12,
        margin: '12px 0',
        textAlign: 'left',
        fontSize: '0.84rem',
        color: 'var(--ink)',
        display: 'flex',
        gap: 10,
        alignItems: 'flex-start',
      }}
    >
      {whatsapp.configured ? (
        <AlertTriangle size={18} style={{ color: 'var(--tin)', flexShrink: 0, marginTop: 2 }} />
      ) : (
        <MessageCircle size={18} style={{ color: 'var(--tin)', flexShrink: 0, marginTop: 2 }} />
      )}
      <div>
        <div style={{ fontWeight: 600 }}>
          {whatsapp.configured
            ? 'WhatsApp Delivery Status'
            : 'WhatsApp Gateway Not Configured Yet'}
        </div>
        {!whatsapp.configured ? (
          <div style={{ marginTop: 2, color: 'var(--ink-muted)' }}>
            Your enquiry was saved, but automatic WhatsApp alerts are awaiting API credentials in Admin Dashboard → Website &amp; Locations.
          </div>
        ) : (
          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 2, fontSize: '0.8rem' }}>
            <div>
              Customer WhatsApp:{' '}
              <strong>{customerSent ? `Sent (${whatsapp.customer?.recipient})` : `Not sent — ${whatsapp.customer?.error || 'failed'}`}</strong>
            </div>
            <div>
              Admin WhatsApp:{' '}
              <strong>{adminSent ? 'Sent' : `Not sent — ${whatsapp.admin?.error || 'failed'}`}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
