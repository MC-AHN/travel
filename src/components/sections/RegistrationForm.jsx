import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2 } from 'lucide-react';
import { createWhatsAppHref, getRegistrationLookupHref, getRegistrationLookupUrl, SectionHeading } from '../ui/common.jsx';
import PhoneNumberField from '../ui/PhoneNumberField.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';
import { defaultPhoneCountry, formatPhoneNumber } from '../../utils/phone-numbers.js';

const steps = ['Paket', 'Data jamaah', 'Kontak utama', 'Tinjau'];
const createInitialTraveler = () => ({
  name: '',
  gender: '',
  birthDate: '',
  passportNumber: '',
  passportExpiry: '',
  healthNotes: ''
});
const initialForm = {
  packageId: '',
  travelers: '1',
  travelersData: [createInitialTraveler()],
  name: '',
  phoneCountry: defaultPhoneCountry,
  phone: '',
  note: ''
};
const registrationApiEnabled = import.meta.env.VITE_REGISTRATION_API_ENABLED === 'true';

function formatPackageName(packageItem) {
  return `${packageItem.title} — ${packageItem.departure}`;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(amount);
}

export default function RegistrationForm() {
  const { content, packages } = useSiteContent();
  const umrahPackages = packages.filter(item => item.category === 'Umrah' && item.isActive !== false);
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState(0);
  const [previewComplete, setPreviewComplete] = useState(false);
  const [registrationResult, setRegistrationResult] = useState(null);
  const [submittingRegistration, setSubmittingRegistration] = useState(false);
  const [apiError, setApiError] = useState('');

  const selectedPackage = umrahPackages.find(item => String(item.id) === form.packageId);
  const whatsappReceiptMessage = registrationResult ? [
    'Assalamu’alaikum, saya ingin mengirimkan struk pendaftaran.',
    `Nama: ${form.name}`,
    `Kode pendaftaran: ${registrationResult.registrationCode}`,
    `Paket: ${registrationResult.packageName} — ${registrationResult.departure}`,
    `Jumlah jamaah: ${registrationResult.travelers}`,
    `Nominal: ${formatCurrency(registrationResult.amount)}`,
    '',
    `Lihat detail dan status pendaftaran: ${getRegistrationLookupUrl()}`,
    '',
    'Mohon bantu cek pendaftaran saya. Terima kasih.'
  ].join('\n') : '';

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm(current => {
      if (name !== 'travelers') return { ...current, [name]: value };
      const count = Number(value);
      const travelersData = Number.isSafeInteger(count) && count > 0 && count <= 100
        ? Array.from({ length: count }, (_, index) => current.travelersData[index] ?? createInitialTraveler())
        : current.travelersData;
      return { ...current, travelers: value, travelersData };
    });
  };

  const updateTraveler = (index, event) => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      travelersData: current.travelersData.map((traveler, travelerIndex) =>
        travelerIndex === index ? { ...traveler, [name]: value } : traveler
      )
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRegistration) return;
    try {
      if (step < steps.length - 1) {
        setStep(current => current + 1);
        return;
      }

      if (registrationApiEnabled) {
        setSubmittingRegistration(true);
        setApiError('');
        const response = await fetch('/api/registrations/submit', {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Pendaftaran gagal dikirim.');
        const submittedRegistration = result.registration;
        if (
          !submittedRegistration ||
          typeof submittedRegistration.registrationCode !== 'string' ||
          !Number.isSafeInteger(submittedRegistration.amount) ||
          typeof submittedRegistration.packageName !== 'string' ||
          typeof submittedRegistration.departure !== 'string'
        ) throw new Error('Respons pendaftaran tidak valid. Silakan coba muat ulang halaman.');
        setRegistrationResult(submittedRegistration);
      }
      setPreviewComplete(true);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Proses pendaftaran gagal.');
    } finally {
      setSubmittingRegistration(false);
    }
  };

  const restartPreview = () => {
    setForm(initialForm);
    setStep(0);
    setPreviewComplete(false);
    setRegistrationResult(null);
    setApiError('');
  };

  return <section className="section registration-section" id="daftar">
    <div className="container registration-layout">
      <div className="registration-intro">
        <SectionHeading
          eyebrow="PENDAFTARAN JAMAAH"
          title={<>Mulai rencanakan<br /><em>perjalanan Anda.</em></>}
          text="Pilih paket dan isi informasi pendaftar. Form dibuat bertahap agar proses pendaftaran lebih mudah diikuti."
          center
        />
        <div className="registration-demo-notice" role="note">
          <strong>{registrationApiEnabled ? 'Pendaftaran online aktif' : 'Pratinjau form'}</strong>
          <span>
            {registrationApiEnabled
              ? 'Data dikirim saat pendaftaran diselesaikan. Simpan kode pendaftaran untuk mengecek statusnya setelah halaman ditutup.'
              : 'Form belum terhubung ke server. Jangan masukkan data pribadi sungguhan.'}
          </span>
        </div>
      </div>

      <div className="registration-card">
        <div className="registration-form-heading">
          <span>FORM PENDAFTARAN</span>
          <strong>Informasi calon jamaah</strong>
        </div>
        {!previewComplete && <p className="registration-lookup-prompt">
          Sudah mendaftar? <a href={getRegistrationLookupHref()}>Cek status pendaftaran</a>
        </p>}

        <ol className="registration-stepper" aria-label="Langkah pendaftaran">
          {steps.map((label, index) => {
            const isComplete = index < step || previewComplete;
            const isCurrent = index === step && !previewComplete;
            return <li
              className={`registration-step${isCurrent ? ' is-current' : ''}${isComplete ? ' is-complete' : ''}`}
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="registration-step-marker" aria-hidden="true">
                {isComplete ? <Check size={15} /> : index + 1}
              </span>
              <span>{label}</span>
            </li>;
          })}
        </ol>

        {previewComplete ? <div className="registration-preview-result registration-confirmation" role="status" aria-live="polite">
          <CheckCircle2 size={38} aria-hidden="true" />
          <h3>{registrationResult ? 'Pendaftaran berhasil dikirim' : 'Pratinjau selesai'}</h3>
          {registrationResult ? <>
            <p>Simpan kode pendaftaran ini. Untuk melihat statusnya nanti, masukkan kode atau nama lengkap beserta nomor telepon yang digunakan di halaman cek pendaftaran.</p>
            <dl>
              <div><dt>Kode pendaftaran</dt><dd>{registrationResult.registrationCode}</dd></div>
              <div><dt>Nama pendaftar</dt><dd>{registrationResult.name}</dd></div>
              <div><dt>Nomor telepon</dt><dd>{registrationResult.phone}</dd></div>
              <div><dt>Paket</dt><dd>{registrationResult.packageName} — {registrationResult.departure}</dd></div>
              <div><dt>Jumlah jamaah</dt><dd>{registrationResult.travelers}</dd></div>
              <div><dt>Total nominal</dt><dd>{formatCurrency(registrationResult.amount)}</dd></div>
              <div><dt>Status pembayaran</dt><dd>Belum dibayar</dd></div>
            </dl>
            <p className="registration-payment-notice" role="note">
              Pembayaran dikonfirmasi manual. Minta rekening resmi melalui WhatsApp dan kirim bukti transfer di chat setelah pembayaran.
              Tombol di bawah hanya menyiapkan pesan pendaftaran; Anda tetap perlu menekan Kirim di WhatsApp.
            </p>
            <a
              className="button button-primary"
              href={createWhatsAppHref(content.site.whatsapp, whatsappReceiptMessage)}
              target="_blank"
              rel="noreferrer"
            >
              Kirim struk ke WhatsApp ({content.site.phoneDisplay})
            </a>
            <a className="registration-edit-link" href={getRegistrationLookupUrl()}>Cek detail dan status pendaftaran</a>
            <button className="button button-outline" type="button" onClick={restartPreview}>Daftar lagi</button>
          </> : <>
            <p>Data tidak dikirim atau disimpan. Sambungkan API dan database untuk mendapatkan kode pendaftaran.</p>
            <button className="button button-outline" type="button" onClick={restartPreview}>Ulangi pratinjau</button>
          </>}
        </div> : <form className="registration-form" onSubmit={handleSubmit}>
          {step === 0 && <>
            <p className="registration-step-description">Pilih paket yang ingin diikuti dan jumlah jamaah.</p>
            <label className="registration-field">
              <span>Paket umrah</span>
              <select name="packageId" value={form.packageId} onChange={updateField} required>
                <option value="" disabled>Pilih paket</option>
                {umrahPackages.map(item => <option value={item.id} key={item.id}>{formatPackageName(item)}</option>)}
              </select>
            </label>

            {selectedPackage && <div className="registration-package-summary">
              <span>Harga per jamaah</span>
              <strong>{selectedPackage.price}</strong>
              <small>{selectedPackage.date} · {selectedPackage.duration}</small>
            </div>}

            <label className="registration-field">
              <span>Jumlah jamaah</span>
              <input
                name="travelers"
                type="number"
                min="1"
                max="100"
                step="1"
                value={form.travelers}
                onChange={updateField}
                required
              />
            </label>
          </>}

          {step === 1 && <>
            <p className="registration-step-description">Isi identitas ringkas setiap jamaah. Data paspor bisa dilengkapi jika belum tersedia.</p>
            {form.travelersData.map((traveler, index) => <fieldset className="registration-traveler" key={index}>
              <legend>Jamaah {index + 1}</legend>
              <label className="registration-field">
                <span>Nama lengkap sesuai paspor</span>
                <input
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Nama lengkap"
                  value={traveler.name}
                  onChange={event => updateTraveler(index, event)}
                  maxLength={150}
                  required
                />
              </label>
              <div className="registration-traveler-fields">
                <label className="registration-field">
                  <span>Jenis kelamin</span>
                  <select name="gender" value={traveler.gender} onChange={event => updateTraveler(index, event)} required>
                    <option value="" disabled>Pilih</option>
                    <option value="male">Laki-laki</option>
                    <option value="female">Perempuan</option>
                  </select>
                </label>
                <label className="registration-field">
                  <span>Tanggal lahir</span>
                  <input
                    name="birthDate"
                    type="date"
                    value={traveler.birthDate}
                    onChange={event => updateTraveler(index, event)}
                    required
                  />
                </label>
              </div>
              <div className="registration-traveler-fields">
                <label className="registration-field">
                  <span>Nomor paspor <small>(opsional)</small></span>
                  <input
                    name="passportNumber"
                    type="text"
                    autoComplete="off"
                    value={traveler.passportNumber}
                    onChange={event => updateTraveler(index, event)}
                    maxLength={20}
                  />
                </label>
                <label className="registration-field">
                  <span>Masa berlaku paspor <small>(opsional)</small></span>
                  <input
                    name="passportExpiry"
                    type="date"
                    value={traveler.passportExpiry}
                    onChange={event => updateTraveler(index, event)}
                  />
                </label>
              </div>
              <label className="registration-field">
                <span>Catatan kesehatan / bantuan khusus <small>(opsional)</small></span>
                <textarea
                  name="healthNotes"
                  rows="2"
                  placeholder="Contoh: alergi obat, obat rutin, perlu kursi roda"
                  value={traveler.healthNotes}
                  onChange={event => updateTraveler(index, event)}
                  maxLength={500}
                />
              </label>
            </fieldset>)}
          </>}

          {step === 2 && <>
            <p className="registration-step-description">Masukkan kontak utama yang dapat dihubungi untuk pendaftaran ini.</p>
            <label className="registration-field">
              <span>Nama pendaftar / kontak utama</span>
              <input
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Contoh: Ahmad Jamaah"
                value={form.name}
                onChange={updateField}
                required
              />
            </label>

            <label className="registration-field">
              <span>Nomor WhatsApp</span>
              <PhoneNumberField
                country={form.phoneCountry}
                number={form.phone}
                onCountryChange={phoneCountry => setForm(current => ({ ...current, phoneCountry }))}
                onNumberChange={phone => setForm(current => ({ ...current, phone }))}
                required
              />
              <small>Nomor Indonesia boleh dimasukkan dengan atau tanpa angka 0 di depan.</small>
            </label>

            <label className="registration-field">
              <span>Catatan <small>(opsional)</small></span>
              <textarea
                name="note"
                rows="3"
                placeholder="Tulis pertanyaan atau kebutuhan khusus."
                value={form.note}
                onChange={updateField}
              />
            </label>
          </>}

          {step === 3 && <div className="registration-review">
            <p className="registration-step-description">Periksa kembali informasi sebelum melanjutkan.</p>
            <dl>
              <div><dt>Paket</dt><dd>{selectedPackage ? formatPackageName(selectedPackage) : 'Belum dipilih'}</dd></div>
              <div><dt>Keberangkatan</dt><dd>{selectedPackage?.date ?? '—'}</dd></div>
              <div><dt>Jumlah jamaah</dt><dd>{form.travelers}</dd></div>
              <div><dt>Nama jamaah</dt><dd>{form.travelersData.map((traveler, index) => `${index + 1}. ${traveler.name}`).join('; ')}</dd></div>
              <div><dt>Nama pendaftar</dt><dd>{form.name}</dd></div>
              <div><dt>Nomor WhatsApp</dt><dd>{formatPhoneNumber(form.phone, form.phoneCountry)}</dd></div>
              {form.note && <div><dt>Catatan</dt><dd>{form.note}</dd></div>}
            </dl>
            <button className="registration-edit-link" type="button" onClick={() => setStep(0)}>Ubah pilihan paket</button>
            <button className="registration-edit-link" type="button" onClick={() => setStep(1)}>Ubah data jamaah</button>
            <button className="registration-edit-link" type="button" onClick={() => setStep(2)}>Ubah kontak utama</button>
          </div>}

          <div className="registration-form-actions">
            {step > 0 && <button className="button button-outline" type="button" onClick={() => setStep(current => current - 1)}>
              <ArrowLeft size={17} /> Kembali
            </button>}
            <button className="button button-primary registration-submit" type="submit" disabled={submittingRegistration}>
              {submittingRegistration ? 'Mengirim pendaftaran…' : step === steps.length - 1
                ? registrationApiEnabled ? 'Kirim pendaftaran' : 'Selesaikan pratinjau'
                : 'Selanjutnya'}
              {!submittingRegistration && step < steps.length - 1 && <ArrowRight size={17} />}
            </button>
          </div>
          {apiError && <p className="registration-api-error" role="alert">{apiError}</p>}
        </form>}
      </div>
    </div>
  </section>;
}
