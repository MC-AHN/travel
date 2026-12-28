import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Download, LogOut, Plus, Save, Search, Trash2, Upload, X } from 'lucide-react';
import { createWhatsAppHref } from '../ui/common.jsx';
import PhoneNumberField from '../ui/PhoneNumberField.jsx';
import { defaultPackages } from '../../cms/defaultContent.js';
import { supabaseBrowserClient } from '../../cms/supabaseClient.js';
import { formatPhoneNumber, splitPhoneNumber } from '../../utils/phone-numbers.js';
import '../../admin.css';

const paymentStatusLabels = {
  unpaid: 'Belum bayar',
  paid: 'Lunas',
  cancelled: 'Dibatalkan'
};
const mediaKeys = new Set(['image', 'src', 'poster', 'video', 'logo', 'symbol', 'backgroundmusic']);
const categories = ['Umrah', 'Hotel', 'Haji', 'Wisata'];

async function apiRequest(path, options = {}) {
  const response = await fetch(`/api/admin/${path}`, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `Permintaan gagal (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result;
}

function humanize(value) {
  if (value === 'included') return 'Fasilitas termasuk';
  if (value === 'excluded') return 'Fasilitas tidak termasuk';
  return String(value)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .replace(/^./, character => character.toUpperCase());
}

function blankLike(value) {
  if (Array.isArray(value)) return [];
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blankLike(item)]));
  }
  if (typeof value === 'number') return 0;
  if (typeof value === 'boolean') return false;
  return '';
}

function blankPackageContent(category = 'Umrah') {
  const template = defaultPackages.find(item => item.category === category) ??
    defaultPackages.find(item => item.category === 'Umrah');
  return { ...blankLike(template), category };
}

function getAtPath(value, path) {
  return path.reduce((current, key) => current?.[key], value);
}

function updateAtPath(value, path, nextValue) {
  if (path.length === 0) return nextValue;
  const [key, ...rest] = path;
  const clone = Array.isArray(value) ? [...value] : { ...value };
  clone[key] = updateAtPath(value[key], rest, nextValue);
  return clone;
}

function getAssetMimeType(asset) {
  if (asset.mimeType) return asset.mimeType;
  const extension = asset.originalName.split('.').at(-1)?.toLowerCase();
  return ({
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    mp4: 'video/mp4',
    mp3: 'audio/mpeg'
  })[extension] ?? '';
}

function getAssetTypeLabel(mimeType) {
  return ({
    'image/jpeg': 'Foto JPEG',
    'image/png': 'Foto PNG',
    'image/webp': 'Foto WebP',
    'video/mp4': 'Video MP4',
    'audio/mpeg': 'Audio MP3'
  })[mimeType] ?? mimeType ?? 'Jenis tidak diketahui';
}

function containsString(value, target) {
  if (value === target) return true;
  if (Array.isArray(value)) return value.some(item => containsString(item, target));
  if (value && typeof value === 'object') return Object.values(value).some(item => containsString(item, target));
  return false;
}

function blankArticle() {
  return {
    tag: '',
    title: '',
    description: '',
    image: '',
    readTime: '5 menit baca',
    introduction: '',
    sections: [{ heading: '', paragraphs: [''], points: [] }]
  };
}

function AssetReferenceSelect({ value, onChange, mediaAssets, acceptType = 'image', required = false }) {
  const availableAssets = mediaAssets.filter(asset => getAssetMimeType(asset).startsWith(`${acceptType}/`));
  const hasCurrentAsset = availableAssets.some(asset => asset.url === value);
  return <select required={required} value={value ?? ''} onChange={event => onChange(event.target.value)}>
    <option value="">Pilih aset dari Pusat Aset</option>
    {value && !hasCurrentAsset && <option value={value}>Aset saat ini (tidak ditemukan di Pusat Aset)</option>}
    {availableAssets.map(asset => <option value={asset.url} key={asset.path}>
      {asset.originalName} · {getAssetTypeLabel(getAssetMimeType(asset))} · {asset.path}
    </option>)}
  </select>;
}

function ContentNode({ name, value, path, onChange, mediaAssets, schemaTemplate }) {
  const arrayTemplate = React.useRef(Array.isArray(value) ? value[0] : undefined);
  if (Array.isArray(value)) {
    const schemaArray = getAtPath(schemaTemplate, path);
    return <fieldset className="admin-content-group">
      <legend>{humanize(name)}</legend>
      <div className="admin-array-items">
        {value.map((item, index) => <div className="admin-array-item" key={`${path.join('-')}-${index}`}>
          <div className="admin-array-item-heading">
            <strong>Item {index + 1}</strong>
            <div className="admin-icon-actions">
              <button
                type="button"
                aria-label={`Pindahkan item ${index + 1} ke atas`}
                disabled={index === 0}
                onClick={() => {
                  const reordered = [...value];
                  [reordered[index - 1], reordered[index]] = [reordered[index], reordered[index - 1]];
                  onChange(path, reordered);
                }}
              ><ArrowUp size={16} /></button>
              <button
                type="button"
                aria-label={`Pindahkan item ${index + 1} ke bawah`}
                disabled={index === value.length - 1}
                onClick={() => {
                  const reordered = [...value];
                  [reordered[index + 1], reordered[index]] = [reordered[index], reordered[index + 1]];
                  onChange(path, reordered);
                }}
              ><ArrowDown size={16} /></button>
              <button
                type="button"
                className="is-danger"
                aria-label={`Hapus item ${index + 1}`}
                onClick={() => onChange(path, value.filter((_entry, itemIndex) => itemIndex !== index))}
              ><Trash2 size={16} /></button>
            </div>
          </div>
          <ContentNode
            name={`${humanize(name)} ${index + 1}`}
            value={item}
            path={[...path, index]}
            onChange={onChange}
            mediaAssets={mediaAssets}
            schemaTemplate={schemaTemplate}
          />
        </div>)}
      </div>
      <button
        className="admin-button admin-button-secondary"
        type="button"
        onClick={() => onChange(path, [...value, blankLike(value[0] ?? arrayTemplate.current ?? schemaArray?.[0] ?? '')])}
      ><Plus size={16} /> Tambah item</button>
    </fieldset>;
  }

  if (value && typeof value === 'object') {
    return <fieldset className="admin-content-group">
      <legend>{humanize(name)}</legend>
      <div className="admin-content-fields">
        {Object.entries(value).map(([key, child]) => <ContentNode
          key={[...path, key].join('.')}
          name={key}
          value={child}
          path={[...path, key]}
          onChange={onChange}
          mediaAssets={mediaAssets}
          schemaTemplate={schemaTemplate}
        />)}
      </div>
    </fieldset>;
  }

  const label = humanize(name);
  if (typeof value === 'boolean') {
    return <label className="admin-toggle-field">
      <input type="checkbox" checked={value} onChange={event => onChange(path, event.target.checked)} />
      <span>{label}</span>
    </label>;
  }

  if (name === 'category') {
    return <label className="admin-field">
      <span>{label}</span>
      <select value={value ?? ''} onChange={event => onChange(path, event.target.value)}>
        {categories.map(category => <option value={category} key={category}>{category}</option>)}
      </select>
    </label>;
  }

  if (mediaKeys.has(name.toLowerCase())) {
    const assetType = name.toLowerCase() === 'video'
      ? 'video'
      : name.toLowerCase() === 'backgroundmusic' ? 'audio' : 'image';
    return <label className="admin-field">
      <span>{label}</span>
      <AssetReferenceSelect
        value={value ?? ''}
        mediaAssets={mediaAssets}
        acceptType={assetType}
        required={name.toLowerCase() === 'image'}
        onChange={nextValue => onChange(path, nextValue)}
      />
      <small>Pilih file yang sudah diunggah ke Pusat Aset.</small>
    </label>;
  }

  const isLongText = typeof value === 'string' &&
    (value.length > 140 || ['description', 'message', 'text', 'quote', 'answer', 'content', 'caption'].includes(name.toLowerCase()));
  return <label className={`admin-field${isLongText ? ' is-wide' : ''}`}>
    <span>{label}</span>
    {isLongText
      ? <textarea rows={Math.min(8, Math.max(3, Math.ceil((value?.length ?? 0) / 100)))} value={value ?? ''} onChange={event => onChange(path, event.target.value)} />
      : <input
        type={typeof value === 'number' ? 'number' : 'text'}
        value={value ?? ''}
        onChange={event => onChange(path, typeof value === 'number' ? Number(event.target.value) : event.target.value)}
      />}
  </label>;
}

function RegistrationDetail({ registrationId, packages, onClose, onSaved, onProofAssetChanged }) {
  const [registration, setRegistration] = useState(null);
  const [form, setForm] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState('unpaid');
  const [proofStoragePath, setProofStoragePath] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofUploading, setProofUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest(`registrations/${registrationId}`).then(detail => {
      if (!active) return;
      const item = detail.registration;
      const phone = splitPhoneNumber(item.phone);
      setRegistration(item);
      setForm({
        name: item.registrant_name,
        phoneCountry: phone.country,
        phone: phone.number,
        packageId: String(item.package_id),
        travelers: String(item.travelers),
        note: item.note ?? ''
      });
      setPaymentStatus(item.payment_status);
      setProofStoragePath(item.proof_storage_path ?? '');
      setProofFile(item.proof_media ?? null);
    }).catch(loadError => {
      if (active) setError(loadError.message);
    });
    return () => { active = false; };
  }, [registrationId]);

  const saveRegistration = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`registrations/${registrationId}`, {
        method: 'PUT',
        body: JSON.stringify({ ...form, travelers: Number(form.travelers), packageId: Number(form.packageId) })
      });
      await onSaved();
      const result = await apiRequest(`registrations/${registrationId}`);
      setRegistration(result.registration);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const savePaymentStatus = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest(`registrations/${registrationId}/payment-status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: paymentStatus,
          proofStoragePath
        })
      });
      const detail = await apiRequest(`registrations/${registrationId}`);
      setRegistration(detail.registration);
      setProofStoragePath(detail.registration.proof_storage_path ?? '');
      setProofFile(detail.registration.proof_media ?? null);
      await onSaved();
      await onProofAssetChanged();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const uploadPaymentProof = async file => {
    setProofUploading(true);
    setError('');
    try {
      if (!supabaseBrowserClient) {
        throw new Error('Unggahan Supabase belum dikonfigurasi untuk website.');
      }
      const uploadUrlResponse = await fetch(`/api/admin/registrations/${registrationId}/proof-upload-url`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, byteSize: file.size })
      });
      const signedUpload = await uploadUrlResponse.json();
      if (!uploadUrlResponse.ok) {
        throw new Error(signedUpload.error || `Gagal menyiapkan unggahan bukti (HTTP ${uploadUrlResponse.status}).`);
      }

      const { error: storageError } = await supabaseBrowserClient.storage
        .from('payment-proofs')
        .uploadToSignedUrl(signedUpload.path, signedUpload.token, file, {
          contentType: file.type,
          upsert: false
        });
      if (storageError) throw storageError;

      const completeResponse = await fetch(`/api/admin/registrations/${registrationId}/proof-complete`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: signedUpload.path,
          mimeType: file.type,
          byteSize: file.size,
          originalName: file.name
        })
      });
      const result = await completeResponse.json();
      if (!completeResponse.ok) {
        throw new Error(result.error || `Gagal menyimpan bukti transfer (HTTP ${completeResponse.status}).`);
      }
      setProofStoragePath(result.media.path);
      setProofFile(result.media);
      await onProofAssetChanged();
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setProofUploading(false);
    }
  };

  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const previewUrl = proofFile ? `/api/admin/payment-proofs/${proofFile.id}/preview` : '';
  const whatsapp = registration?.phone?.replace(/\D/g, '').replace(/^0/, '62');
  const totalAmount = Number(registration?.submitted_amount_idr);

  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section className="admin-detail-panel" role="dialog" aria-modal="true" aria-labelledby="admin-detail-title">
      <div className="admin-detail-heading">
        <div>
          <span className="admin-eyebrow">DETAIL PENDAFTARAN</span>
          <h2 id="admin-detail-title">{registration?.registration_code ?? 'Memuat data…'}</h2>
        </div>
        <button className="admin-icon-button" type="button" onClick={onClose} aria-label="Tutup detail"><X /></button>
      </div>
      {error && <p className="admin-alert is-error" role="alert">{error}</p>}
      {!registration || !form ? <p className="admin-loading">Memuat detail pendaftaran…</p> : <>
        <div className="admin-registration-summary">
          <span>Status: <strong>{paymentStatusLabels[registration.payment_status] ?? registration.payment_status}</strong></span>
          <span>Total pendaftaran: <strong>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(totalAmount)}</strong></span>
          {whatsapp && <a
            href={createWhatsAppHref(
              whatsapp,
              `Assalamu’alaikum ${registration.registrant_name}, kami dari Safar Wisata Madina ingin menindaklanjuti pendaftaran ${registration.registration_code}${registration.package_name ? ` untuk paket ${registration.package_name}` : ''}. Apakah ada yang bisa kami bantu?`
            )}
            target="_blank"
            rel="noreferrer"
          >Hubungi jamaah via WhatsApp</a>}
        </div>

        <section className="admin-traveler-details">
          <h3>Identitas tiap jamaah</h3>
          {(registration.travelers_data ?? []).length > 0
            ? <ol>{registration.travelers_data.map((traveler, index) => <li key={`${traveler.name}-${index}`}>
              <strong>{traveler.name}</strong>
              <span>{traveler.gender === 'female' ? 'Perempuan' : 'Laki-laki'} · Lahir {traveler.birthDate}</span>
              {traveler.passportNumber && <span>Paspor: {traveler.passportNumber}</span>}
              {traveler.passportExpiry && <span>Berlaku sampai: {traveler.passportExpiry}</span>}
              {traveler.healthNotes && <span>Catatan kesehatan: {traveler.healthNotes}</span>}
            </li>)}</ol>
            : <p>Data identitas per jamaah belum tersedia pada pendaftaran lama.</p>}
        </section>

        <form className="admin-form" onSubmit={saveRegistration}>
          <h3>Data pendaftar</h3>
          <div className="admin-form-grid">
            <label className="admin-field"><span>Nama</span><input name="name" value={form.name} onChange={updateForm} required maxLength={150} /></label>
            <label className="admin-field">
              <span>Nomor WhatsApp</span>
              <PhoneNumberField
                country={form.phoneCountry}
                number={form.phone}
                onCountryChange={phoneCountry => setForm(current => ({ ...current, phoneCountry }))}
                onNumberChange={phone => setForm(current => ({ ...current, phone }))}
                required
              />
            </label>
            <div className="admin-package-traveler-row">
              <label className="admin-field"><span>Paket</span>
                <select name="packageId" value={form.packageId} onChange={updateForm}>
                  {!packages.some(item => item.isActive && item.category === 'Umrah' && String(item.id) === form.packageId) &&
                    <option value={form.packageId}>{registration.package_name} — paket tidak aktif atau sudah dihapus</option>}
                  {packages.filter(item => item.isActive && item.category === 'Umrah').map(item =>
                    <option value={item.id} key={item.id}>{item.title} — {item.departure}</option>
                  )}
                </select>
              </label>
              <label className="admin-field"><span>Jumlah jamaah</span><input name="travelers" type="number" min="1" max="100" value={form.travelers} onChange={updateForm} required /></label>
            </div>
            <label className="admin-field is-wide"><span>Catatan</span><textarea name="note" rows="3" maxLength={2000} value={form.note} onChange={updateForm} /></label>
          </div>
          <button className="admin-button admin-button-primary" type="submit" disabled={busy}><Save size={16} /> Simpan data pendaftar</button>
        </form>

        <form className="admin-form" onSubmit={savePaymentStatus}>
          <h3>Pembayaran manual</h3>
          <label className="admin-field"><span>Status pembayaran</span>
            <select value={paymentStatus} onChange={event => setPaymentStatus(event.target.value)}>
              {Object.entries(paymentStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field"><span>Unggah bukti transfer (JPG, PNG, WebP, atau PDF)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={proofUploading || busy}
              onChange={event => {
                const file = event.target.files?.[0];
                if (file) void uploadPaymentProof(file);
                event.target.value = '';
              }}
            />
            <small>
              File baru disimpan privat dan hanya dapat dibuka admin. Maksimal 15 MB.
              {proofFile && ` Bukti terpilih: ${proofFile.originalName} (${getAssetTypeLabel(proofFile.mime_type ?? proofFile.mimeType)}).`}
              {proofUploading && ' Sedang mengunggah…'}
            </small>
          </label>
          {previewUrl && <div className="admin-proof-preview">
            <iframe src={previewUrl} title="Pratinjau bukti transfer" referrerPolicy="no-referrer" />
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
            >Buka bukti transfer</a>
          </div>}
          <button className="admin-button admin-button-primary" type="submit" disabled={busy || proofUploading}><Check size={16} /> Simpan status pembayaran</button>
        </form>
      </>}
    </section>
  </div>;
}

export default function AdminPage() {
  const [admin, setAdmin] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [login, setLogin] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState('registrations');
  const [registrations, setRegistrations] = useState([]);
  const [registrationCount, setRegistrationCount] = useState(0);
  const [page, setPage] = useState(1);
  const [registrationRefresh, setRegistrationRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRegistrationId, setSelectedRegistrationId] = useState('');
  const [packages, setPackages] = useState([]);
  const [packageDraft, setPackageDraft] = useState(null);
  const [articleDraft, setArticleDraft] = useState(null);
  const [articleIndex, setArticleIndex] = useState(-1);
  const [galleryDraft, setGalleryDraft] = useState(null);
  const [content, setContent] = useState(null);
  const [mediaAssets, setMediaAssets] = useState([]);
  const [proofAssets, setProofAssets] = useState([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [proofLoading, setProofLoading] = useState(false);
  const [mediaRefresh, setMediaRefresh] = useState(0);
  const [deletingMediaPath, setDeletingMediaPath] = useState('');
  const [deletingProofId, setDeletingProofId] = useState('');
  const [saving, setSaving] = useState(false);
  const [workingMessage, setWorkingMessage] = useState('');
  const [pageError, setPageError] = useState('');

  const loadAdminData = async () => {
    const [packageResult, contentResult] = await Promise.all([
      apiRequest('packages'),
      apiRequest('content')
    ]);
    setPackages(packageResult.packages);
    setContent(contentResult.content);
  };

  useEffect(() => {
    let active = true;
    apiRequest('session').then(result => {
      if (!active) return;
      setAdmin(result.admin);
      return loadAdminData();
    }).catch(error => {
      if (!active || error.status === 401) return;
      setPageError(error.message);
    }).finally(() => {
      if (active) setCheckingSession(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!admin || tab !== 'registrations') return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({ page: String(page) });
      if (search.trim()) query.set('q', search.trim());
      if (statusFilter) query.set('status', statusFilter);
      apiRequest(`registrations?${query}`).then(result => {
        if (!active) return;
        setRegistrations(result.registrations);
        setRegistrationCount(result.total);
        setPageError('');
      }).catch(error => {
        if (active) setPageError(error.message);
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [admin, tab, page, search, statusFilter, registrationRefresh]);

  useEffect(() => {
    if (!admin) return undefined;
    let active = true;
    setMediaLoading(true);
    setProofLoading(true);
    apiRequest('media').then(result => {
      if (active) setMediaAssets(result.assets);
    }).catch(error => {
      if (active) setPageError(error.message);
    }).finally(() => {
      if (active) setMediaLoading(false);
    });
    apiRequest('payment-proofs').then(result => {
      if (active) setProofAssets(result.assets);
    }).catch(error => {
      if (active) setPageError(error.message);
    }).finally(() => {
      if (active) setProofLoading(false);
    });
    return () => { active = false; };
  }, [admin, mediaRefresh]);

  const uploadMedia = async file => {
    setPageError('');
    setWorkingMessage(`Mengunggah ${file.name}…`);
    try {
      if (!supabaseBrowserClient) {
        throw new Error('Unggahan Supabase belum dikonfigurasi untuk website.');
      }
      const uploadResponse = await fetch('/api/admin/media/upload-url', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType: file.type, byteSize: file.size })
      });
      const signedUpload = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(signedUpload.error || `Gagal menyiapkan unggahan (HTTP ${uploadResponse.status}).`);

      const { error: storageError } = await supabaseBrowserClient.storage
        .from('site-media')
        .uploadToSignedUrl(signedUpload.path, signedUpload.token, file, {
          contentType: file.type,
          upsert: false
        });
      if (storageError) throw storageError;

      const completeResponse = await fetch('/api/admin/media/complete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: signedUpload.path,
          mimeType: file.type,
          byteSize: file.size,
          originalName: file.name
        })
      });
      const result = await completeResponse.json();
      if (!completeResponse.ok) throw new Error(result.error || `Gagal menyimpan media (HTTP ${completeResponse.status}).`);
      setMediaRefresh(current => current + 1);
      setWorkingMessage('Media berhasil diunggah.');
    } catch (error) {
      setPageError(error.message);
      setWorkingMessage('');
    }
  };

  const submitLogin = async event => {
    event.preventDefault();
    setLoginError('');
    setPageError('');
    try {
      const result = await apiRequest('login', {
        method: 'POST',
        body: JSON.stringify(login)
      });
      setAdmin(result.admin);
      setLogin(current => ({ ...current, password: '' }));
      try {
        await loadAdminData();
      } catch (error) {
        setPageError(error.message);
      }
    } catch (error) {
      setLoginError(error.message);
    }
  };

  const logout = async () => {
    try {
      await apiRequest('logout', { method: 'POST', body: '{}' });
      setAdmin(null);
      setPackages([]);
      setContent(null);
      setMediaAssets([]);
      setProofAssets([]);
      setRegistrations([]);
    } catch (error) {
      setPageError(error.message);
    }
  };

  const savePackage = async event => {
    event.preventDefault();
    if (!packageDraft) return;
    setSaving(true);
    setPageError('');
    try {
      const { id, isActive = true, sortOrder = packages.length, packageKey, ...packageContent } = packageDraft;
      const path = id ? `packages/${id}` : 'packages';
      const result = await apiRequest(path, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({ package: packageContent, isActive, sortOrder })
      });
      setPackageDraft(null);
      setMediaRefresh(current => current + 1);
      setWorkingMessage('Paket berhasil disimpan.');
      setPackages(current => {
        const next = current.filter(item => item.id !== result.package.id);
        return [...next, result.package].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      if (isActive === false && Number(content?.welcomePoster?.packageId) === id) {
        setContent(current => {
          if (!current) return current;
          const welcomePoster = { ...current.welcomePoster };
          delete welcomePoster.packageId;
          return { ...current, welcomePoster };
        });
      }
    } catch (error) {
      setPageError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleWelcomePosterPin = async item => {
    const isPinned = Number(content?.welcomePoster?.packageId) === item.id;
    setSaving(true);
    setPageError('');
    try {
      const result = await apiRequest(`packages/${item.id}/welcome-pin`, {
        method: 'POST',
        body: JSON.stringify({ pinned: !isPinned })
      });
      setContent(result.content);
      setWorkingMessage(isPinned
        ? 'Pin poster sambutan dilepas.'
        : `Paket "${item.title}" dipin sebagai poster sambutan.`);
    } catch (error) {
      setPageError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const saveGalleryItem = async event => {
    event.preventDefault();
    if (!galleryDraft) return;
    setSaving(true);
    setPageError('');
    try {
      const { isNew, ...item } = galleryDraft;
      const result = await apiRequest(isNew ? 'gallery' : `gallery/${encodeURIComponent(item.id)}`, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify({ item })
      });
      setContent(current => ({
        ...current,
        gallery: { ...current.gallery, items: result.items }
      }));
      setMediaRefresh(current => current + 1);
      setGalleryDraft(null);
      setWorkingMessage(isNew ? 'Media berhasil ditambahkan ke galeri.' : 'Media galeri berhasil diperbarui.');
    } catch (error) {
      setPageError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteGalleryItem = async item => {
    if (!window.confirm(`Hapus "${item.title}" dari galeri?`)) return;
    setPageError('');
    try {
      const result = await apiRequest(`gallery/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      setContent(current => ({
        ...current,
        gallery: { ...current.gallery, items: result.items }
      }));
      setMediaRefresh(current => current + 1);
      setWorkingMessage('Item dihapus dari galeri.');
    } catch (error) {
      setPageError(error.message);
    }
  };

  const deleteMediaAsset = async asset => {
    const isUsedInDraft = [content, packageDraft, articleDraft, galleryDraft]
      .some(draft => containsString(draft, asset.url));
    if (asset.isReferenced || isUsedInDraft ||
      !window.confirm(`Hapus file "${asset.originalName}" secara permanen dari Supabase Storage?`)) return;
    setDeletingMediaPath(asset.path);
    setPageError('');
    try {
      await apiRequest('media/object', {
        method: 'DELETE',
        body: JSON.stringify({ path: asset.path })
      });
      setMediaAssets(current => current.filter(item => item.path !== asset.path));
      setWorkingMessage('File aset berhasil dihapus dari Storage.');
    } catch (error) {
      setPageError(error.message);
    } finally {
      setDeletingMediaPath('');
    }
  };

  const deleteProofAsset = async asset => {
    if (asset.isReferenced ||
      !window.confirm(`Hapus permanen bukti transfer "${asset.originalName}" dari penyimpanan privat?`)) return;
    setDeletingProofId(asset.path);
    setPageError('');
    try {
      await apiRequest('payment-proofs/object', {
        method: 'DELETE',
        body: { path: asset.path }
      });
      setProofAssets(current => current.filter(item => item.path !== asset.path));
      setWorkingMessage('Bukti transfer dihapus dari penyimpanan privat.');
    } catch (error) {
      setPageError(error.message);
    } finally {
      setDeletingProofId('');
    }
  };

  if (checkingSession) return <main className="admin-loading-screen"><p>Memeriksa sesi admin…</p></main>;
  if (!admin) return <main className="admin-login-screen">
    <section className="admin-login-card">
      <span className="admin-eyebrow">DASHBOARD WEBSITE</span>
      <h1>Masuk sebagai admin</h1>
      <p>Kelola pendaftaran, paket, media website, dan artikel Safar Wisata Madina.</p>
      {pageError && <p className="admin-alert is-error" role="alert">{pageError}</p>}
      <form className="admin-form" onSubmit={submitLogin}>
        <label className="admin-field"><span>Username</span><input autoComplete="username" value={login.username} onChange={event => setLogin(current => ({ ...current, username: event.target.value }))} required /></label>
        <label className="admin-field"><span>Password</span><input type="password" autoComplete="current-password" value={login.password} onChange={event => setLogin(current => ({ ...current, password: event.target.value }))} required /></label>
        {loginError && <p className="admin-alert is-error" role="alert">{loginError}</p>}
        <button className="admin-button admin-button-primary" type="submit">Masuk dashboard</button>
      </form>
    </section>
  </main>;

  const totalPages = Math.max(1, Math.ceil(registrationCount / 25));
  const packageContent = packageDraft && Object.fromEntries(
    Object.entries(packageDraft).filter(([key]) => !['id', 'packageKey', 'isActive', 'sortOrder'].includes(key))
  );
  const updatePackage = (path, nextValue) => setPackageDraft(current => {
    const editable = Object.fromEntries(
      Object.entries(current).filter(([key]) => !['id', 'packageKey', 'isActive', 'sortOrder'].includes(key))
    );
    if (!current.id && path.length === 1 && path[0] === 'category') {
      const nextContent = blankPackageContent(nextValue);
      for (const key of ['title', 'departure', 'image', 'tag', 'highlight']) {
        if (key in nextContent && editable[key]) nextContent[key] = editable[key];
      }
      return { ...current, ...nextContent };
    }
    return { ...current, ...updateAtPath(editable, path, nextValue) };
  });

  return <main className="admin-shell">
    <header className="admin-topbar">
      <a className="admin-brand" href="/">Safar Wisata Madina <span>Dashboard</span></a>
      <div className="admin-user-actions">
        <span>{admin.username}</span>
        <button className="admin-button admin-button-secondary" type="button" onClick={logout}><LogOut size={16} /> Keluar</button>
      </div>
    </header>
    <div className="admin-main">
      <div className="admin-page-heading">
        <div><span className="admin-eyebrow">PANEL PENGELOLAAN</span><h1>Dashboard admin</h1></div>
        <a className="admin-button admin-button-secondary" href="/" target="_blank" rel="noreferrer">Lihat website</a>
      </div>
      <nav className="admin-tabs" aria-label="Menu dashboard">
        {[
          ['registrations', 'Pendaftaran'],
          ['packages', 'Paket'],
          ['media', 'Pusat Aset'],
          ['gallery', 'Galeri'],
          ['articles', 'Artikel']
        ].map(([value, label]) => <button
          type="button"
          className={tab === value ? 'is-active' : ''}
          aria-current={tab === value ? 'page' : undefined}
          onClick={() => { setTab(value); setPageError(''); setWorkingMessage(''); }}
          key={value}
        >{label}</button>)}
      </nav>
      {pageError && <p className="admin-alert is-error" role="alert">{pageError}</p>}
      {workingMessage && <p className="admin-alert is-success" role="status">{workingMessage}</p>}

      {tab === 'registrations' && <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Data pendaftar</h2><p>{registrationCount} pendaftaran tersimpan</p></div>
          <a className="admin-button admin-button-secondary" href="/api/admin/registrations/export.csv"><Download size={16} /> Ekspor CSV</a>
        </div>
        <div className="admin-list-tools">
          <label className="admin-search"><Search size={17} /><input placeholder="Cari nama, kode, paket, atau WhatsApp" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
          <select aria-label="Filter status pembayaran" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setPage(1); }}>
            <option value="">Semua status pembayaran</option>
            {Object.entries(paymentStatusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Kode / Nama</th><th>Paket</th><th>Kontak</th><th>Nominal</th><th>Status</th><th>Tanggal</th><th></th></tr></thead>
            <tbody>{registrations.map(item => <tr key={item.id}>
              <td><strong>{item.registration_code}</strong><span>{item.registrant_name}</span></td>
              <td>{item.package_name}<small>Keberangkatan: {item.departure}</small></td>
              <td>{formatPhoneNumber(item.phone)}</td>
              <td>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(item.submitted_amount_idr))}</td>
              <td><span className={`admin-status status-${item.payment_status}`}>{paymentStatusLabels[item.payment_status] ?? item.payment_status}</span></td>
              <td>{new Date(item.created_at).toLocaleDateString('id-ID')}</td>
              <td><button className="admin-button admin-button-secondary" type="button" onClick={() => setSelectedRegistrationId(item.id)}>Detail</button></td>
            </tr>)}
              {registrations.length === 0 && <tr><td className="admin-empty" colSpan="7">Belum ada pendaftaran untuk filter ini.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="admin-pagination">
          <span>Halaman {page} dari {totalPages}</span>
          <div>
            <button type="button" className="admin-button admin-button-secondary" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Sebelumnya</button>
            <button type="button" className="admin-button admin-button-secondary" disabled={page >= totalPages} onClick={() => setPage(current => current + 1)}>Berikutnya</button>
          </div>
        </div>
      </section>}

      {tab === 'packages' && <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Kelola paket</h2><p>Tambah, ubah, urutkan, nonaktifkan, atau hapus paket.</p></div>
          <button className="admin-button admin-button-primary" type="button" onClick={() => setPackageDraft({
            ...blankPackageContent(),
            isActive: true,
            sortOrder: packages.length
          })}><Plus size={16} /> Tambah paket</button>
        </div>
        {packageDraft && <form className="admin-package-editor" onSubmit={savePackage}>
          <div className="admin-panel-heading">
            <h3>{packageDraft.id ? 'Ubah paket' : 'Paket baru'}</h3>
            <button className="admin-icon-button" type="button" aria-label="Tutup editor paket" onClick={() => setPackageDraft(null)}><X /></button>
          </div>
          <ContentNode
            name="Informasi paket"
            value={packageContent}
            path={[]}
            onChange={updatePackage}
            mediaAssets={mediaAssets}
            schemaTemplate={defaultPackages.find(item => item.category === packageDraft.category) ?? defaultPackages[0]}
          />
          <label className="admin-field"><span>Urutan tampil</span><input type="number" value={packageDraft.sortOrder ?? 0} onChange={event => setPackageDraft(current => ({ ...current, sortOrder: Number(event.target.value) }))} /></label>
          <label className="admin-toggle-field"><input type="checkbox" checked={packageDraft.isActive !== false} onChange={event => setPackageDraft(current => ({ ...current, isActive: event.target.checked }))} /><span>Tampilkan paket di website</span></label>
          <div className="admin-form-actions">
            <button className="admin-button admin-button-primary" type="submit" disabled={saving}><Save size={16} /> Simpan paket</button>
            <button className="admin-button admin-button-secondary" type="button" onClick={() => setPackageDraft(null)}>Batal</button>
          </div>
        </form>}
        <div className="admin-package-list">
          {packages.map(item => {
            const isWelcomePinned = Number(content?.welcomePoster?.packageId) === item.id;
            return <article className={`admin-package-item${item.isActive ? '' : ' is-inactive'}`} key={item.id}>
              {item.image && <img src={item.image} alt="" />}
              <div className="admin-package-info">
                <span>{item.category} {item.isActive ? '' : '· Tidak ditampilkan'} {isWelcomePinned ? '· Poster sambutan' : ''}</span>
                <strong>{item.title}</strong>
                <small>{item.departure} · {item.duration} · {item.price}</small>
              </div>
              <div className="admin-package-actions">
                <button className="admin-button admin-button-secondary" type="button" onClick={() => {
                  const { id, isActive, sortOrder, ...packageContent } = item;
                  setPackageDraft({ ...packageContent, id, isActive, sortOrder });
                }}>Ubah</button>
                <button
                  className={`admin-button ${isWelcomePinned ? 'admin-button-primary' : 'admin-button-secondary'}`}
                  type="button"
                  disabled={saving || (!isWelcomePinned && (!item.isActive || !item.image))}
                  title={!isWelcomePinned && (!item.isActive || !item.image)
                    ? 'Paket harus aktif dan memiliki gambar untuk dipin.'
                    : undefined}
                  onClick={() => void toggleWelcomePosterPin(item)}
                >
                  {isWelcomePinned ? <Check size={15} /> : <Plus size={15} />}
                  {isWelcomePinned ? 'Lepas pin poster' : 'Pin poster sambutan'}
                </button>
                {item.isActive && <button className="admin-button admin-button-danger" type="button" onClick={async () => {
                  if (!window.confirm(`Nonaktifkan paket "${item.title}"?`)) return;
                  try {
                    await apiRequest(`packages/${item.id}/deactivate`, { method: 'POST', body: '{}' });
                    setPackages(current => current.map(pkg => pkg.id === item.id ? { ...pkg, isActive: false } : pkg));
                    if (isWelcomePinned) {
                      setContent(current => {
                        if (!current) return current;
                        const welcomePoster = { ...current.welcomePoster };
                        delete welcomePoster.packageId;
                        return { ...current, welcomePoster };
                      });
                    }
                    setWorkingMessage('Paket dinonaktifkan.');
                  } catch (error) {
                    setPageError(error.message);
                  }
                }}><Trash2 size={15} /> Nonaktifkan</button>}
                <button className="admin-button admin-button-danger" type="button" onClick={async () => {
                  if (!window.confirm(`Hapus permanen paket "${item.title}"? Data pendaftar dan riwayatnya tetap disimpan.`)) return;
                  setPageError('');
                  try {
                    await apiRequest(`packages/${item.id}`, { method: 'DELETE' });
                    setPackages(current => current.filter(pkg => pkg.id !== item.id));
                    if (isWelcomePinned) {
                      setContent(current => {
                        if (!current) return current;
                        const welcomePoster = { ...current.welcomePoster };
                        delete welcomePoster.packageId;
                        return { ...current, welcomePoster };
                      });
                    }
                    setMediaRefresh(current => current + 1);
                    setWorkingMessage('Paket dihapus. File gambarnya kini bisa dihapus jika tidak dipakai di tempat lain.');
                  } catch (error) {
                    setPageError(error.message);
                  }
                }}><Trash2 size={15} /> Hapus paket</button>
              </div>
            </article>;
          })}
        </div>
      </section>}

      {tab === 'media' && content && <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Pusat Aset</h2><p>Unggah dan hapus file di sini. Paket dan galeri memilih file yang tersimpan di Pusat Aset.</p></div>
        </div>
        <div className="admin-panel-heading admin-media-library-heading">
          <div><h3>Semua aset</h3><p>File yang masih dipakai tidak dapat dihapus sampai referensinya diganti atau dihapus.</p></div>
          <label className="admin-upload-button">
            <Upload size={15} /> Unggah aset
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,audio/mpeg"
              onChange={event => {
                const file = event.target.files?.[0];
                if (file) void uploadMedia(file);
                event.target.value = '';
              }}
            />
          </label>
        </div>
        {mediaLoading ? <p className="admin-loading">Memuat daftar aset…</p> : <div className="admin-media-grid">
          {mediaAssets.map(asset => {
            const mimeType = getAssetMimeType(asset);
            const isVideo = mimeType.startsWith('video/');
            const isAudio = mimeType.startsWith('audio/');
            const isReferenced = asset.isReferenced ||
              [content, packages, packageDraft, articleDraft, galleryDraft].some(draft => containsString(draft, asset.url));
            return <article className="admin-media-card" key={asset.path}>
              <div className="admin-media-preview admin-media-preview-contained">
                {isVideo
                  ? <video src={asset.url} controls muted preload="metadata" />
                  : isAudio
                    ? <audio src={asset.url} controls preload="metadata" />
                    : mimeType.startsWith('image/')
                      ? <img src={asset.url} alt="" loading="lazy" />
                      : <a href={asset.url} target="_blank" rel="noreferrer">Buka file</a>}
              </div>
              <strong>{asset.originalName}</strong>
              <small>{getAssetTypeLabel(mimeType)} · {asset.path} · {asset.byteSize ? `${(asset.byteSize / 1024 / 1024).toFixed(1)} MB` : 'Ukuran tidak diketahui'}</small>
              <span className={`admin-media-usage${isReferenced ? ' is-used' : ''}`}>
                {isReferenced ? 'Sedang digunakan' : 'Tidak digunakan'}
              </span>
              <button
                className="admin-button admin-button-danger"
                type="button"
                disabled={isReferenced || deletingMediaPath === asset.path}
                onClick={() => void deleteMediaAsset({ ...asset, isReferenced })}
              >
                <Trash2 size={15} /> {deletingMediaPath === asset.path ? 'Menghapus…' : 'Hapus permanen'}
              </button>
            </article>;
          })}
          {!mediaAssets.length && <p className="admin-empty">Belum ada file di Pusat Aset.</p>}
        </div>}
        <div className="admin-panel-heading admin-media-library-heading">
          <div><h3>Bukti transfer (privat)</h3><p>Dokumen ini hanya dapat dibuka admin. File yang masih terhubung ke pendaftaran tidak dapat dihapus.</p></div>
        </div>
        {proofLoading ? <p className="admin-loading">Memuat bukti transfer…</p> : <div className="admin-media-grid">
          {proofAssets.map(asset => <article className="admin-media-card" key={asset.path}>
            <strong>{asset.originalName}</strong>
            <small>{getAssetTypeLabel(asset.mimeType)} · {asset.path} · {asset.byteSize ? `${(asset.byteSize / 1024 / 1024).toFixed(1)} MB` : 'Ukuran tidak diketahui'}</small>
            <span className={`admin-media-usage${asset.isReferenced ? ' is-used' : ''}`}>
              {asset.isReferenced ? 'Terhubung ke pendaftaran' : 'Tidak terhubung'}
            </span>
            <div className="admin-gallery-actions">
              {asset.id
                ? <a className="admin-button admin-button-secondary" href={`/api/admin/payment-proofs/${asset.id}/preview`} target="_blank" rel="noreferrer">Buka privat</a>
                : <span className="admin-media-usage">Belum terindeks</span>}
              <button
                className="admin-button admin-button-danger"
                type="button"
                disabled={asset.isReferenced || deletingProofId === asset.path}
                onClick={() => void deleteProofAsset(asset)}
              >
                <Trash2 size={15} /> {deletingProofId === asset.path ? 'Menghapus…' : 'Hapus permanen'}
              </button>
            </div>
          </article>)}
          {!proofAssets.length && <p className="admin-empty">Belum ada bukti transfer yang diunggah.</p>}
        </div>}
      </section>}

      {tab === 'gallery' && content && <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Kelola galeri</h2><p>Tambah foto atau video perjalanan, ganti file media, atau hapus item dari halaman galeri.</p></div>
          <button className="admin-button admin-button-primary" type="button" onClick={() => setGalleryDraft({
            isNew: true, type: 'photo', title: '', description: '', alt: '', src: ''
          })}><Plus size={16} /> Tambah media</button>
        </div>
        {galleryDraft && <form className="admin-package-editor" onSubmit={saveGalleryItem}>
          <div className="admin-panel-heading">
            <h3>{galleryDraft.isNew ? 'Media galeri baru' : `Ganti media: ${galleryDraft.title}`}</h3>
            <button className="admin-icon-button" type="button" aria-label="Tutup editor galeri" onClick={() => setGalleryDraft(null)}><X /></button>
          </div>
          {galleryDraft.isNew && <label className="admin-field"><span>Jenis media</span>
            <select value={galleryDraft.type} onChange={event => setGalleryDraft(current => ({
              ...current,
              type: event.target.value,
              src: '',
              ...(event.target.value === 'photo' ? { poster: '' } : {})
            }))}>
              <option value="photo">Foto</option>
              <option value="video">Video</option>
            </select>
          </label>}
          <label className="admin-field"><span>Judul</span><input value={galleryDraft.title} maxLength="200" required onChange={event => setGalleryDraft(current => ({ ...current, title: event.target.value }))} /></label>
          <label className="admin-field"><span>Deskripsi</span><textarea rows="3" maxLength="1000" value={galleryDraft.description} onChange={event => setGalleryDraft(current => ({ ...current, description: event.target.value }))} /></label>
          {galleryDraft.type === 'photo' && <label className="admin-field"><span>Teks alternatif foto (opsional)</span><input value={galleryDraft.alt ?? ''} maxLength="300" onChange={event => setGalleryDraft(current => ({ ...current, alt: event.target.value }))} /></label>}
          <label className="admin-field"><span>{galleryDraft.type === 'video' ? 'Video dari Pusat Aset' : 'Foto dari Pusat Aset'}</span>
            <AssetReferenceSelect
              value={galleryDraft.src}
              mediaAssets={mediaAssets}
              acceptType={galleryDraft.type === 'video' ? 'video' : 'image'}
              required
              onChange={src => setGalleryDraft(current => ({ ...current, src }))}
            />
          </label>
          {galleryDraft.type === 'video' && <label className="admin-field"><span>Gambar sampul dari Pusat Aset</span>
            <AssetReferenceSelect
              value={galleryDraft.poster ?? ''}
              mediaAssets={mediaAssets}
              acceptType="image"
              required
              onChange={poster => setGalleryDraft(current => ({ ...current, poster }))}
            />
          </label>}
          <div className="admin-gallery-previews">
            {galleryDraft.src && (galleryDraft.type === 'video'
              ? <video src={galleryDraft.src} controls muted preload="metadata" />
              : <img src={galleryDraft.src} alt="" />)}
            {galleryDraft.type === 'video' && galleryDraft.poster && <img src={galleryDraft.poster} alt="Pratinjau gambar sampul" />}
          </div>
          <div className="admin-form-actions">
            <button className="admin-button admin-button-primary" type="submit" disabled={saving || !galleryDraft.src || (galleryDraft.type === 'video' && !galleryDraft.poster)}><Save size={16} /> Simpan galeri</button>
            <button className="admin-button admin-button-secondary" type="button" onClick={() => setGalleryDraft(null)}>Batal</button>
          </div>
        </form>}
        <div className="admin-gallery-grid">
          {(content.gallery?.items ?? []).map(item => <article className="admin-media-card" key={item.id}>
            <div className="admin-media-preview">
              {item.type === 'video'
                ? <video src={item.src} poster={item.poster} controls muted preload="metadata" />
                : <img src={item.src} alt={item.alt ?? ''} loading="lazy" />}
            </div>
            <strong>{item.title}</strong>
            <small>{item.type === 'video' ? 'Video' : 'Foto'}</small>
            <div className="admin-gallery-actions">
              <button className="admin-button admin-button-secondary" type="button" onClick={() => setGalleryDraft({ ...item, isNew: false })}>Ganti media</button>
              <button className="admin-button admin-button-danger" type="button" onClick={() => void deleteGalleryItem(item)}><Trash2 size={15} /> Hapus</button>
            </div>
          </article>)}
          {(content.gallery?.items ?? []).length === 0 && <p className="admin-empty">Belum ada media di galeri.</p>}
        </div>
      </section>}

      {tab === 'articles' && content && <section className="admin-panel">
        <div className="admin-panel-heading">
          <div><h2>Kelola artikel</h2><p>Tambah, edit, atau hapus artikel yang tampil di website.</p></div>
          <button className="admin-button admin-button-primary" type="button" onClick={() => {
            setArticleIndex(-1);
            setArticleDraft(blankArticle());
          }}><Plus size={16} /> Tambah artikel</button>
        </div>
        {articleDraft && <form className="admin-package-editor" onSubmit={async event => {
          event.preventDefault();
          setSaving(true);
          setPageError('');
          try {
            const path = articleIndex < 0 ? 'articles' : `articles/${articleIndex}`;
            const result = await apiRequest(path, {
              method: articleIndex < 0 ? 'POST' : 'PUT',
              body: JSON.stringify({ article: articleDraft })
            });
            setContent(current => ({
              ...current,
              articles: { ...current.articles, items: result.articles }
            }));
            setMediaRefresh(current => current + 1);
            setArticleDraft(null);
            setWorkingMessage('Artikel berhasil disimpan.');
          } catch (error) {
            setPageError(error.message);
          } finally {
            setSaving(false);
          }
        }}>
          <div className="admin-panel-heading">
            <h3>{articleIndex < 0 ? 'Artikel baru' : 'Ubah artikel'}</h3>
            <button className="admin-icon-button" type="button" aria-label="Tutup editor artikel" onClick={() => setArticleDraft(null)}><X /></button>
          </div>
          <ContentNode
            name="Artikel"
            value={articleDraft}
            path={[]}
            onChange={(path, value) => setArticleDraft(current => updateAtPath(current, path, value))}
            mediaAssets={mediaAssets}
          />
          <div className="admin-form-actions">
            <button className="admin-button admin-button-primary" type="submit" disabled={saving}><Save size={16} /> Simpan artikel</button>
            <button className="admin-button admin-button-secondary" type="button" onClick={() => setArticleDraft(null)}>Batal</button>
          </div>
        </form>}
        <div className="admin-article-list">
          {(content.articles?.items ?? []).map((article, index) => <article className="admin-article-item" key={`${index}-${article.title}`}>
            <img src={article.image} alt="" loading="lazy" />
            <div className="admin-article-info">
              <span>{article.tag}</span>
              <strong>{article.title}</strong>
              <small>{article.readTime}</small>
            </div>
            <div className="admin-package-actions">
              <button className="admin-button admin-button-secondary" type="button" onClick={() => {
                setArticleIndex(index);
                setArticleDraft(structuredClone(article));
              }}>Ubah</button>
              <button className="admin-button admin-button-danger" type="button" onClick={async () => {
                if (!window.confirm(`Hapus artikel "${article.title}"?`)) return;
                try {
                  const result = await apiRequest(`articles/${index}`, { method: 'DELETE' });
                  setContent(current => ({
                    ...current,
                    articles: { ...current.articles, items: result.articles }
                  }));
                  setMediaRefresh(current => current + 1);
                  setWorkingMessage('Artikel dihapus.');
                } catch (error) {
                  setPageError(error.message);
                }
              }}><Trash2 size={15} /> Hapus</button>
            </div>
          </article>)}
          {(content.articles?.items ?? []).length === 0 && <p className="admin-empty">Belum ada artikel.</p>}
        </div>
      </section>}
    </div>
    {selectedRegistrationId && <RegistrationDetail
      registrationId={selectedRegistrationId}
      packages={packages}
      onClose={() => setSelectedRegistrationId('')}
      onSaved={() => setRegistrationRefresh(current => current + 1)}
      onProofAssetChanged={() => setMediaRefresh(current => current + 1)}
    />}
  </main>;
}
