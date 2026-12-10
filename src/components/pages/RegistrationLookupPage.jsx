import React, { useState } from 'react';
import { createWhatsAppHref, getSiteBasePath, SectionHeading } from '../ui/common.jsx';
import PhoneNumberField from '../ui/PhoneNumberField.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';
import { defaultPhoneCountry } from '../../utils/phone-numbers.js';

const paymentStatusLabels = {
  unpaid: 'Belum dibayar',
  paid: 'Lunas',
  cancelled: 'Dibatalkan'
};

function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(amount);
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short'
  }).format(date);
}

export default function RegistrationLookupPage() {
  const { content } = useSiteContent();
  const [form, setForm] = useState({
    lookupValue: '',
    phoneCountry: defaultPhoneCountry,
    phone: ''
  });
  const [registration, setRegistration] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const updateField = event => {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    if (loading) return;

    setLoading(true);
    setError('');
    setRegistration(null);
    try {
      const response = await fetch('/api/registrations/lookup', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Data pendaftaran gagal dicari.');
      if (!result.registration || typeof result.registration.registrationCode !== 'string') {
        throw new Error('Respons pencarian tidak valid. Silakan coba lagi.');
      }
      setRegistration(result.registration);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Data pendaftaran gagal dicari.');
    } finally {
      setLoading(false);
    }
  };

  const paymentStatus = registration && paymentStatusLabels[registration.paymentStatus];

  return <section className="section registration-section registration-lookup-section">
    <div className="container registration-layout">
      <div className="registration-intro">
        <SectionHeading
          eyebrow="CEK PENDAFTARAN"
          title={<>Lihat detail dan<br /><em>status pembayaran.</em></>}
          text="Masukkan kode pendaftaran atau nama lengkap, serta nomor telepon yang digunakan saat mendaftar."
          center
        />
      </div>

      <div className="registration-card">
        <div className="registration-form-heading">
          <span>PENCARIAN PENDAFTARAN</span>
          <strong>Verifikasi data pendaftaran</strong>
        </div>
        <form className="registration-form registration-lookup-form" onSubmit={handleSubmit}>
          <label className="registration-field">
            <span>Kode pendaftaran / nama lengkap</span>
            <input
              name="lookupValue"
              type="text"
              autoComplete="off"
              placeholder="Contoh: 123-456 atau Ahmad Jamaah"
              value={form.lookupValue}
              onChange={updateField}
              required
              maxLength={150}
            />
          </label>
          <label className="registration-field">
            <span>Nomor telepon / WhatsApp</span>
            <PhoneNumberField
              country={form.phoneCountry}
              number={form.phone}
              onCountryChange={phoneCountry => setForm(current => ({ ...current, phoneCountry }))}
              onNumberChange={phone => setForm(current => ({ ...current, phone }))}
              autoComplete="tel"
              placeholder="Nomor yang digunakan saat mendaftar"
              required
            />
          </label>
          <div className="registration-form-actions">
            <button className="button button-primary registration-submit" type="submit" disabled={loading}>
              {loading ? 'Mencari…' : 'Cek pendaftaran'}
            </button>
          </div>
          {error && <p className="registration-api-error" role="alert">{error}</p>}
        </form>

        {registration && <section className="registration-lookup-result" aria-live="polite">
          <h3>Detail pendaftaran</h3>
          <dl>
            <div><dt>Kode pendaftaran</dt><dd>{registration.registrationCode}</dd></div>
            <div><dt>Nama pendaftar</dt><dd>{registration.name}</dd></div>
            <div><dt>Nomor telepon</dt><dd>{registration.phone}</dd></div>
            <div><dt>Paket</dt><dd>{registration.packageName} — {registration.departure}</dd></div>
            <div><dt>Durasi</dt><dd>{registration.duration}</dd></div>
            <div><dt>Jumlah jamaah</dt><dd>{registration.travelers}</dd></div>
            <div><dt>Total nominal</dt><dd>{formatCurrency(registration.amount)}</dd></div>
            <div><dt>Status pembayaran</dt><dd className={`payment-status payment-status-${registration.paymentStatus}`}>{paymentStatus ?? 'Perlu konfirmasi admin'}</dd></div>
            <div><dt>Waktu pendaftaran</dt><dd>{formatDateTime(registration.createdAt)}</dd></div>
            {registration.paymentStatus === 'paid' && <div><dt>Waktu pembayaran</dt><dd>{formatDateTime(registration.paidAt)}</dd></div>}
          </dl>
        </section>}

        <a
          className="registration-lookup-help"
          href={createWhatsAppHref(content.site.whatsapp, 'Assalamu’alaikum, saya ingin meminta bantuan untuk mengecek pendaftaran.')}
          target="_blank"
          rel="noreferrer"
        >
          Butuh bantuan mencari pendaftaran? Hubungi Admin.
        </a>
        <a className="registration-edit-link" href={`${getSiteBasePath()}daftar`}>Kembali ke formulir pendaftaran</a>
      </div>
    </div>
  </section>;
}
