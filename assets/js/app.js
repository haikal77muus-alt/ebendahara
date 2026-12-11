/**
 * ============================================================
 * E-Bendahara — app.js
 * Seluruh Logika Interaktif Frontend, Kalkulator Cek Fisik,
 * Render Tabel, Modal, Cetak LPJ, & Backup/Restore JSON
 * ============================================================
 */

// ============================================================
// STATE APLIKASI
// ============================================================
let currentTab = 'dashboard';
let periodeList = [];
let activePeriodeId = null;
let matriksData = [];
let matriksTipeBulan = 'juli_juni';
let bukukasData = [];
let pinjamanData = [];
let allMasterSantri = [];
let currentCicilSisa = 0;

// ============================================================
// HELPER: Format Rupiah & Tanggal & Ikon Aman
// ============================================================
function renderIcons() {
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
        try { lucide.createIcons(); } catch (e) { console.warn('[Lucide] Error:', e); }
    }
}

function formatRp(num) {
    const n = parseFloat(num) || 0;
    return 'Rp ' + n.toLocaleString('id-ID');
}

function formatTarifMini(num) {
    const n = parseFloat(num) || 0;
    if (n <= 0) return 'Gratis';
    if (n >= 1000000) return (n / 1000000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + 'jt';
    if (n >= 1000) return (n / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + 'rb';
    return String(n);
}

function formatTanggal(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const hari = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
    const bln = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    return hari[d.getDay()] + ', ' + d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear();
}

function formatHariTanggal(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const hari = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const pad = (n) => String(n).padStart(2, '0');
    return `${hari[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatTanggalShort(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// ============================================================
// HELPER: Bulan & Urutan
// ============================================================
const BULAN_NAMA = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const BULAN_SHORT = ['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function getBulanNama(m) {
    return BULAN_NAMA[m] || ('Bulan ' + m);
}

function getBulanShort(m) {
    return BULAN_SHORT[m] || String(m);
}

function getBulanOrder(tipe) {
    if (tipe === 'juli_juni') return [7,8,9,10,11,12,1,2,3,4,5,6];
    return [1,2,3,4,5,6,7,8,9,10,11,12];
}

// ============================================================
// TOAST NOTIFICATION (Modern Toast tanpa alert() bawaan)
// ============================================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = {
        success: 'check-circle',
        error: 'x-circle',
        info: 'info',
        warning: 'alert-triangle'
    };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-5 h-5 shrink-0"></i><span>${message}</span>`;
    container.appendChild(toast);
    renderIcons();
    setTimeout(() => { 
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// ============================================================
// MODAL CONTROLLER
// ============================================================
function openModal(id) {
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove('hidden');
        el.classList.add('show');
    }
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) {
        el.classList.remove('show');
    }
}

// ============================================================
// TAB NAVIGATION
// ============================================================
const TAB_TITLES = {
    dashboard: { icon: 'layout-dashboard', text: 'Dashboard Ringkasan Kas' },
    matriks:   { icon: 'grid-3x3',         text: 'Kas Santri Bulanan' },
    bukukas:   { icon: 'book-open',        text: 'Buku Kas Umum' },
    pinjaman:  { icon: 'hand-coins',       text: 'Pinjaman / Kasbon' },
    tugas:     { icon: 'clipboard-check',  text: 'Tugas & Pengingat Bendahara' }
};

function switchTab(tab) {
    currentTab = tab;
    // Simpan tab aktif agar tidak reset saat refresh
    try { sessionStorage.setItem('ebendahara_active_tab', tab); } catch(e) {}
    // Update active tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    // Toggle active panels & trigger fade-in
    document.querySelectorAll('.tab-content').forEach(panel => {
        const isCurrent = (panel.id === 'tab-' + tab);
        panel.classList.toggle('hidden', !isCurrent);
        if (isCurrent) {
            panel.classList.remove('animate-fade-in');
            void panel.offsetWidth;
            panel.classList.add('animate-fade-in');
        }
    });
    // Update toolbar title
    const info = TAB_TITLES[tab] || TAB_TITLES['dashboard'];
    document.getElementById('page-title').innerHTML =
        `<i data-lucide="${info.icon}" class="w-5 h-5 text-blue-500"></i> ${info.text}`;
    renderIcons();

    // Terapkan hak akses UI
    Auth.applyUIPermissions();

    // Reload tab data
    if (activePeriodeId) {
        if (tab === 'dashboard') loadDashboard();
        if (tab === 'matriks')   loadMatriks();
        if (tab === 'bukukas')   loadBukuKas();
        if (tab === 'pinjaman')  loadPinjaman();
        if (tab === 'tugas')     loadTugas();
    }
}

function renderCurrentTab() {
    // Pulihkan tab terakhir yang dibuka sebelum refresh (jangan selalu ke dashboard)
    const savedTab = sessionStorage.getItem('ebendahara_active_tab');
    const validTabs = ['dashboard', 'matriks', 'bukukas', 'pinjaman', 'tugas'];
    const targetTab = (savedTab && validTabs.includes(savedTab)) ? savedTab : (currentTab || 'dashboard');
    switchTab(targetTab);
}

// ============================================================
// PERIODE (TAHUN AJARAN)
// ============================================================
function loadPeriode() {
    periodeList = Storage.getPeriodes();
    renderPeriodeDropdown();
}

function renderPeriodeDropdown() {
    const sel = document.getElementById('periode-select');
    if (!sel) return;
    sel.innerHTML = '';
    periodeList.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.nama_periode;
        if (p.is_active === 1) opt.selected = true;
        sel.appendChild(opt);
    });

    const active = Storage.getActivePeriode();
    if (active) {
        activePeriodeId = active.id;
        sel.value = activePeriodeId;
    } else if (periodeList.length > 0) {
        activePeriodeId = periodeList[0].id;
        sel.value = activePeriodeId;
    }

    // Status tombol hapus periode
    const btnHapus = document.getElementById('btn-hapus-periode');
    if (btnHapus) {
        if (!Auth.isBendaharaUtama()) {
            btnHapus.style.display = 'none';
        } else {
            btnHapus.style.display = 'inline-flex';
            if (periodeList.length <= 1) {
                btnHapus.classList.add('opacity-40', 'cursor-not-allowed');
                btnHapus.title = 'Minimal harus tersisa 1 periode aktif (tidak dapat dihapus)';
            } else {
                btnHapus.classList.remove('opacity-40', 'cursor-not-allowed');
                btnHapus.title = 'Hapus Periode Aktif';
            }
        }
    }

    if (activePeriodeId) {
        loadAllData();
    }
}

function onPeriodeChange() {
    if (typeof flushPendingTarifSave === 'function') flushPendingTarifSave();
    const sel = document.getElementById('periode-select');
    activePeriodeId = parseInt(sel.value);
    Storage.setActivePeriode(activePeriodeId);
    loadAllData();
}

function loadAllData() {
    loadDashboard();
    if (currentTab === 'matriks')  loadMatriks();
    if (currentTab === 'bukukas')  loadBukuKas();
    if (currentTab === 'pinjaman') loadPinjaman();
    if (currentTab === 'tugas')    loadTugas();
    if (typeof refreshTugasBadgesAndNotif === 'function') refreshTugasBadgesAndNotif(false);
}

// ============================================================
// TAMBAH PERIODE BARU (Modal)
// ============================================================
function openModalTambahPeriode() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    document.getElementById('mp-nama').value = '';
    document.getElementById('mp-tipe').value = 'juli_juni';
    document.getElementById('mp-saldo').checked = true;
    openModal('modal-periode');
}

function simpanPeriodeBaru() {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const nama  = document.getElementById('mp-nama').value.trim();
    const tipe  = document.getElementById('mp-tipe').value;
    const saldo = document.getElementById('mp-saldo').checked;

    if (!nama) {
        showToast('Nama periode wajib diisi', 'warning');
        return;
    }

    try {
        const p = Storage.addPeriode({
            nama_periode: nama,
            tipe_bulan: tipe,
            bawa_saldo: saldo,
            dari_periode_id: activePeriodeId
        });
        showToast(`Periode baru "${p.nama_periode}" berhasil dibuat!`, 'success');
        closeModal('modal-periode');
        loadPeriode();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// HAPUS PERIODE AKTIF (Modal Khusus Bendahara Utama)
// ============================================================
function konfirmasiHapusPeriode() {
    if (!Auth.isBendaharaUtama()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk menghapus periode.', 'warning');
        return;
    }

    if (!activePeriodeId) {
        showToast('Tidak ada periode aktif yang dipilih', 'warning');
        return;
    }

    if (periodeList.length <= 1) {
        showToast('Tidak dapat menghapus: Minimal harus tersisa 1 periode aktif dalam sistem!', 'warning');
        return;
    }

    const currentP = periodeList.find(p => p.id === activePeriodeId);
    const nama = currentP ? currentP.nama_periode : 'Periode ini';
    document.getElementById('mhp-nama-periode').textContent = `"${nama}"`;
    openModal('modal-hapus-periode');
    renderIcons();
}

function prosesHapusPeriode() {
    if (!Auth.isBendaharaUtama()) {
        showToast('Akses ditolak!', 'error');
        closeModal('modal-hapus-periode');
        return;
    }

    if (!activePeriodeId) return;

    try {
        const deleted = Storage.deletePeriode(activePeriodeId);
        showToast(`Periode "${deleted.nama_periode}" berhasil dihapus`, 'success');
        closeModal('modal-hapus-periode');
        loadPeriode();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// DASHBOARD
// ============================================================
function loadDashboard() {
    if (!activePeriodeId) return;

    // 1. Buku Kas Summary
    const bkResult = Storage.getBukuKas(activePeriodeId);
    bukukasData = bkResult.data;
    document.getElementById('card-saldo').textContent  = formatRp(bkResult.saldo);
    document.getElementById('card-debit').textContent  = formatRp(bkResult.total_debit);
    document.getElementById('card-kredit').textContent = formatRp(bkResult.total_kredit);
    renderDashTransaksi(bkResult.data);

    // 2. Pinjaman Summary
    const pjResult = Storage.getPinjaman(activePeriodeId);
    pinjamanData = pjResult.data;
    document.getElementById('card-pinjaman').textContent = formatRp(pjResult.total_belum_kembali);
    renderDashPinjaman(pjResult.data);

    // 3. Matriks Data & Kepatuhan Iuran
    const mkResult = Storage.getMatriksByPeriode(activePeriodeId);
    matriksData = mkResult.data;
    matriksTipeBulan = mkResult.tipe_bulan;
    renderProgressBar();
}

function renderProgressBar() {
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12
    // Santri boyong TIDAK DIHITUNG TUNGGAKAN, hanya santri aktif yang dihitung
    const activeSantri = matriksData.filter(s => s.is_active === 1);
    const total = activeSantri.length;
    if (total === 0) {
        document.getElementById('progress-fill').style.width = '0%';
        document.getElementById('progress-label').textContent = '0%';
        document.getElementById('progress-detail').textContent = 'Belum ada data santri aktif pada periode ini';
        const elBelum = document.getElementById('dash-belum-santri');
        const elTarget = document.getElementById('dash-target-kurang');
        if (elBelum) elBelum.textContent = '0';
        if (elTarget) elTarget.textContent = 'Rp 0';
        return;
    }
    let sudah = 0;
    activeSantri.forEach(s => {
        if (s.status && s.status[currentMonth] === 'sudah') sudah++;
    });
    const sisaBelum = Math.max(0, total - sudah);
    const tarifKas = Storage.getTarifBulan(activePeriodeId, currentMonth);
    const targetKurang = sisaBelum * tarifKas;
    const pct = Math.round((sudah / total) * 100);

    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-label').textContent = pct + '%';
    document.getElementById('progress-detail').textContent =
        `${sudah} dari ${total} santri aktif sudah bayar kas bulan ${getBulanNama(currentMonth)}. Santri boyong dikecualikan dari perhitungan.`;

    const elBelum = document.getElementById('dash-belum-santri');
    const elTarget = document.getElementById('dash-target-kurang');
    if (elBelum) elBelum.textContent = sisaBelum;
    if (elTarget) elTarget.textContent = formatRp(targetKurang);
}

function renderDashPinjaman(data) {
    const container = document.getElementById('dash-pinjaman-list');
    const belumLunas = data.filter(p => p.total_kembali < p.total_ambil);
    if (belumLunas.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-400 flex items-center gap-1.5 py-2"><i data-lucide="check-circle" class="w-4 h-4 text-emerald-500"></i> Seluruh pinjaman sudah lunas tercatat</p>';
        renderIcons();
        return;
    }
    container.innerHTML = belumLunas.map(p => {
        const sisa = p.total_ambil - p.total_kembali;
        return `<div class="flex items-center justify-between bg-amber-50 rounded-lg px-3 py-2 border border-amber-200">
            <div>
                <p class="text-sm font-semibold text-slate-700">${escHtml(p.nama_peminjam)}</p>
                <p class="text-xs text-slate-400">${escHtml(p.keperluan || '-')}</p>
            </div>
            <span class="badge-kurang">Kurang ${formatRp(sisa)}</span>
        </div>`;
    }).join('');
}

function renderDashTransaksi(data) {
    const container = document.getElementById('dash-transaksi-list');
    const last5 = data.slice(-5).reverse();
    if (last5.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-400 py-2">Belum ada transaksi di Buku Kas</p>';
        return;
    }
    container.innerHTML = last5.map(t => {
        const isDebit = t.debit > 0;
        return `<div class="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 border border-slate-200">
            <div>
                <p class="text-sm font-semibold text-slate-700">${escHtml(t.nama_barang || '-')}</p>
                <p class="text-xs text-slate-400">${formatTanggalShort(t.tanggal)} • ${escHtml(t.keterangan || '-')}</p>
            </div>
            <span class="text-sm font-bold ${isDebit ? 'text-green-600' : 'text-red-600'}">
                ${isDebit ? '+' : '-'} ${formatRp(isDebit ? t.debit : t.kredit)}
            </span>
        </div>`;
    }).join('');
}

// ============================================================
// MATRIKS KAS BULANAN
// ============================================================
let matriksSearchQuery = '';
let _matriksSearchTimer = null;
let _calcTarifSaveTimer = null;
let _pendingTarifSave = null;
let _lastCalcPeriodeId = null;

function getFilteredMatriksList() {
    let list = matriksData || [];
    if (matriksSearchQuery) {
        list = list.filter(s =>
            (s.nama_santri && s.nama_santri.toLowerCase().includes(matriksSearchQuery)) ||
            (s.kamar_kelas && s.kamar_kelas.toLowerCase().includes(matriksSearchQuery)) ||
            (s.keterangan && s.keterangan.toLowerCase().includes(matriksSearchQuery))
        );
    }
    return list;
}

function getEffectiveTarifMap() {
    const map = Storage.getAllTarifBulan(activePeriodeId);
    if (_pendingTarifSave && _pendingTarifSave.periodeId === activePeriodeId) {
        map[_pendingTarifSave.bulan] = _pendingTarifSave.nominal;
    }
    return map;
}

function formatTunggakanCellInner(isBoyong, bulanBelum, tunggakan) {
    if (isBoyong) {
        return `<span class="text-slate-400 italic font-normal">Rp 0 <span class="block text-[10px]">(Boyong)</span></span>`;
    }
    if (bulanBelum === 0) {
        return `<span class="text-emerald-600 font-semibold">Rp 0 <span class="block text-[10px]">✓ Lunas</span></span>`;
    }
    return `<span class="text-rose-600 font-bold">${formatRp(tunggakan)} <span class="block text-[10px] font-normal text-rose-500">${bulanBelum} bln belum</span></span>`;
}

function loadMatriks() {
    if (!activePeriodeId) return;
    const mkResult = Storage.getMatriksByPeriode(activePeriodeId);
    matriksData = mkResult.data;
    matriksTipeBulan = mkResult.tipe_bulan;
    populateCalcBulan();
    syncCalcTarifInput();
    renderMatriksTable();
    hitungCekFisik();
}

function filterMatriksSantri() {
    const input = document.getElementById('matriks-search-input');
    const clearBtn = document.getElementById('btn-clear-search-matriks');
    matriksSearchQuery = (input?.value || '').trim().toLowerCase();
    if (clearBtn) {
        clearBtn.style.display = matriksSearchQuery ? 'inline-flex' : 'none';
    }
    if (_matriksSearchTimer) clearTimeout(_matriksSearchTimer);
    _matriksSearchTimer = setTimeout(() => {
        _matriksSearchTimer = null;
        renderMatriksTable();
    }, 90);
}

function clearMatriksSearch() {
    if (_matriksSearchTimer) {
        clearTimeout(_matriksSearchTimer);
        _matriksSearchTimer = null;
    }
    const input = document.getElementById('matriks-search-input');
    if (input) input.value = '';
    const clearBtn = document.getElementById('btn-clear-search-matriks');
    if (clearBtn) clearBtn.style.display = 'none';
    matriksSearchQuery = '';
    renderMatriksTable();
    if (input) input.focus();
}

function renderMatriksTable() {
    const bulanOrder = getBulanOrder(matriksTipeBulan);
    const thead = document.getElementById('matriks-thead');
    const tbody = document.getElementById('matriks-tbody');
    const isReadOnly = Auth.isReadOnly();
    const tarifMap = getEffectiveTarifMap();

    // Header Kolom
    let headerHTML = '<tr><th class="col-no">No</th><th class="col-nama">Nama Santri</th>';
    bulanOrder.forEach(b => {
        headerHTML += `<th>${getBulanShort(b)}<span id="matriks-th-tarif-${b}" class="block text-[9px] font-normal text-slate-300 leading-tight">${formatTarifMini(tarifMap[b])}</span></th>`;
    });
    // Kolom Tunggakan setelah bulan terakhir, sebelum Aksi, lalu Keterangan di sebelahnya Aksi
    headerHTML += '<th class="col-tunggakan">Tunggakan</th>';
    if (!isReadOnly) {
        headerHTML += '<th class="no-print col-aksi">Aksi</th>';
    }
    headerHTML += '<th class="col-ket min-w-[130px]">Keterangan</th>';
    headerHTML += '</tr>';
    thead.innerHTML = headerHTML;

    // Filter pencarian santri jika input terisi
    const displayList = getFilteredMatriksList();

    const countDisplay = document.getElementById('matriks-count-display');
    if (countDisplay) {
        countDisplay.textContent = displayList.length;
    }

    // Body
    const totalCols = bulanOrder.length + (isReadOnly ? 4 : 5);
    if (displayList.length === 0) {
        const msg = matriksSearchQuery 
            ? `Tidak ada santri yang cocok dengan kata kunci "${escHtml(matriksSearchQuery)}".`
            : `Belum ada data santri aktif. Tambahkan santri baru di form atas.`;
        tbody.innerHTML = `<tr><td colspan="${totalCols}" class="py-8 text-center text-slate-400 text-sm">${msg}</td></tr>`;
        return;
    }

    let bodyHTML = '';
    let totalTunggakanAll = 0;
    let totalBulanBelumAll = 0;
    let activeSantriCount = 0;

    displayList.forEach((s, idx) => {
        const isBoyong = (s.is_active === 0);
        if (!isBoyong) activeSantriCount++;
        const rowClass = isBoyong ? 'row-boyong' : '';
        bodyHTML += `<tr data-santri-id="${s.id}" class="${rowClass}">`;
        bodyHTML += `<td class="col-no">${idx + 1}</td>`;
        const hasCustomClass = s.kamar_kelas && s.kamar_kelas !== 'Kamar Asrama' && s.kamar_kelas !== '-';
        bodyHTML += `<td class="col-nama">
            <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-semibold ${isBoyong ? 'text-slate-600' : 'text-slate-800'}">${escHtml(s.nama_santri)}</span>
                ${isBoyong ? '<span class="badge-status-boyong">Boyong</span>' : ''}
            </div>
            ${hasCustomClass ? `
                <span class="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded text-[10px] ${isBoyong ? 'text-slate-400 bg-slate-100' : 'text-blue-700 bg-blue-50 border border-blue-200'} font-medium">
                    ${escHtml(s.kamar_kelas)}
                </span>
            ` : (isReadOnly ? '' : `
                <button type="button" class="text-[10px] text-slate-400 hover:text-blue-600 italic block mt-0.5 transition" title="Klik untuk atur kelas santri ini" onclick="openEditSantriModal(${s.id})">
                    + atur kelas
                </button>
            `)}
        </td>`;

        // Hitung tunggakan personal per-santri sesuai tarif masing-masing bulan
        let bulanBelum = 0;
        let tunggakan = 0;
        bulanOrder.forEach(b => {
            const st = (s.status && s.status[b]) ? s.status[b] : 'kosong';
            const label = st === 'sudah' ? 'Sudah' : (st === 'belum' ? 'Blom' : '-');
            const clickAttr = isReadOnly
                ? `onclick="showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah status kas.', 'warning')"`
                : `onclick="toggleStatus(${s.id}, ${b}, this)"`;
            bodyHTML += `<td class="status-cell status-${st}" data-santri-id="${s.id}" data-bulan="${b}" data-status="${st}" ${clickAttr} title="Klik untuk mengubah status">${label}</td>`;

            if (!isBoyong && st !== 'sudah') {
                bulanBelum++;
                tunggakan += (tarifMap[b] !== undefined ? tarifMap[b] : 10000);
            }
        });

        // Kolom Tunggakan personal
        if (!isBoyong) {
            totalTunggakanAll += tunggakan;
            totalBulanBelumAll += bulanBelum;
        }
        bodyHTML += `<td class="col-tunggakan text-center text-xs">${formatTunggakanCellInner(isBoyong, bulanBelum, tunggakan)}</td>`;

        if (!isReadOnly) {
            bodyHTML += `<td class="no-print col-aksi">
                <div class="flex items-center justify-center gap-1">
                    <button class="p-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition" title="Edit Data, Kelas & Keterangan Santri" onclick="openEditSantriModal(${s.id})">
                        <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                    </button>
                    ${isBoyong ? `
                        <button class="px-2 py-0.5 text-[11px] rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-medium" title="Aktifkan Kembali ke Pondok" onclick="toggleStatusSantri(${s.id}, 1, '${escHtml(s.nama_santri)}')">Aktifkan</button>
                    ` : `
                        <button class="px-1.5 py-0.5 text-[11px] rounded bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 font-medium" title="Tandai Santri Lulus / Boyong" onclick="toggleStatusSantri(${s.id}, 0, '${escHtml(s.nama_santri)}')">Boyong</button>
                    `}
                    <button class="btn-danger p-1" title="Hapus Permanen dari Master Data" onclick="konfirmasiHapusSantri(${s.id}, '${escHtml(s.nama_santri)}')"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
            </td>`;
        }

        // Kolom Keterangan di sebelah Aksi (untuk catatan santri masuk pertengahan tahun, dll)
        const ketText = (s.keterangan || '').trim();
        if (ketText) {
            bodyHTML += `<td class="col-ket text-center">
                ${isReadOnly
                    ? `<span class="inline-block text-[11px] text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 whitespace-normal max-w-[170px] leading-snug">${escHtml(ketText)}</span>`
                    : `<button type="button" onclick="openEditSantriModal(${s.id}, 'keterangan')" class="text-[11px] text-slate-700 hover:text-blue-700 bg-slate-50 hover:bg-blue-50 px-2 py-0.5 rounded border border-slate-200 whitespace-normal max-w-[170px] leading-snug transition" title="Klik untuk ubah keterangan">${escHtml(ketText)}</button>`
                }
            </td>`;
        } else {
            bodyHTML += `<td class="col-ket text-center">
                ${isReadOnly
                    ? `<span class="text-slate-300 text-xs">-</span>`
                    : `<button type="button" onclick="openEditSantriModal(${s.id}, 'keterangan')" class="text-[11px] text-slate-400 hover:text-blue-600 italic px-1.5 py-0.5 rounded hover:bg-blue-50 transition whitespace-nowrap" title="Tambah keterangan (misal: masuk pertengahan)">+ ket</button>`
                }
            </td>`;
        }
        bodyHTML += '</tr>';
    });

    // Footer subtotal tunggakan keseluruhan santri aktif
    bodyHTML += `<tr class="bg-slate-50 border-t-2 border-slate-300 font-semibold">
        <td id="matriks-total-tunggakan-label" colspan="${bulanOrder.length + 2}" class="text-right text-xs text-slate-600 py-2.5 px-3">
            Total Tunggakan ${activeSantriCount} Santri Aktif (${totalBulanBelumAll} bulan belum):
        </td>
        <td id="matriks-total-tunggakan-val" class="text-center text-sm font-bold ${totalTunggakanAll > 0 ? 'text-rose-700 bg-rose-50' : 'text-emerald-700 bg-emerald-50'} py-2.5 rounded">
            ${totalTunggakanAll > 0 ? formatRp(totalTunggakanAll) : 'Rp 0 ✓'}
        </td>
        ${!isReadOnly ? '<td class="no-print col-aksi"></td>' : ''}
        <td class="col-ket"></td>
    </tr>`;

    tbody.innerHTML = bodyHTML;
    renderIcons();
}

function updateRowTunggakanUI(trEl, santri, bulanOrder, tarifMap) {
    if (!trEl || !santri) return;
    const tdTunggakan = trEl.querySelector('.col-tunggakan');
    if (!tdTunggakan) return;
    const isBoyong = (santri.is_active === 0);
    let bulanBelum = 0;
    let tunggakan = 0;
    if (!isBoyong) {
        for (let i = 0; i < bulanOrder.length; i++) {
            const b = bulanOrder[i];
            const st = (santri.status && santri.status[b]) ? santri.status[b] : 'kosong';
            if (st !== 'sudah') {
                bulanBelum++;
                tunggakan += (tarifMap[b] !== undefined ? tarifMap[b] : 10000);
            }
        }
    }
    tdTunggakan.innerHTML = formatTunggakanCellInner(isBoyong, bulanBelum, tunggakan);
}

function updateMatriksFooterTunggakanUI(bulanOrder, tarifMap) {
    const elLabel = document.getElementById('matriks-total-tunggakan-label');
    const elVal = document.getElementById('matriks-total-tunggakan-val');
    if (!elLabel || !elVal) return;

    const displayList = getFilteredMatriksList();
    let totalTunggakanAll = 0;
    let totalBulanBelumAll = 0;
    let activeSantriCount = 0;

    for (let i = 0; i < displayList.length; i++) {
        const s = displayList[i];
        if (s.is_active === 0) continue;
        activeSantriCount++;
        for (let j = 0; j < bulanOrder.length; j++) {
            const b = bulanOrder[j];
            const st = (s.status && s.status[b]) ? s.status[b] : 'kosong';
            if (st !== 'sudah') {
                totalBulanBelumAll++;
                totalTunggakanAll += (tarifMap[b] !== undefined ? tarifMap[b] : 10000);
            }
        }
    }

    elLabel.textContent = `Total Tunggakan ${activeSantriCount} Santri Aktif (${totalBulanBelumAll} bulan belum):`;
    elVal.className = `text-center text-sm font-bold ${totalTunggakanAll > 0 ? 'text-rose-700 bg-rose-50' : 'text-emerald-700 bg-emerald-50'} py-2.5 rounded`;
    elVal.textContent = totalTunggakanAll > 0 ? formatRp(totalTunggakanAll) : 'Rp 0 ✓';
}

function recalculateAllMatriksTunggakanUI() {
    const tbody = document.getElementById('matriks-tbody');
    if (!tbody) return;
    const bulanOrder = getBulanOrder(matriksTipeBulan);
    const tarifMap = getEffectiveTarifMap();
    const displayList = getFilteredMatriksList();
    const santriById = Object.create(null);
    for (let i = 0; i < displayList.length; i++) {
        santriById[displayList[i].id] = displayList[i];
    }

    const rows = tbody.querySelectorAll('tr[data-santri-id]');
    rows.forEach(trEl => {
        const sid = parseInt(trEl.getAttribute('data-santri-id'), 10);
        const santri = santriById[sid];
        if (santri) {
            updateRowTunggakanUI(trEl, santri, bulanOrder, tarifMap);
        }
    });
    updateMatriksFooterTunggakanUI(bulanOrder, tarifMap);
}

function toggleStatus(santriId, bulan, cellOrStatus) {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah status kas.', 'warning');
        return;
    }

    const isCellEl = (cellOrStatus && typeof cellOrStatus === 'object' && cellOrStatus.nodeType === 1);
    const santri = matriksData.find(s => s.id === santriId);
    const currentStatus = isCellEl
        ? (cellOrStatus.dataset.status || 'kosong')
        : (typeof cellOrStatus === 'string' ? cellOrStatus : ((santri && santri.status && santri.status[bulan]) || 'kosong'));

    // Siklus status: sudah -> belum -> kosong (-) -> sudah
    const cycle = { 'sudah': 'belum', 'belum': 'kosong', 'kosong': 'sudah' };
    const newStatus = cycle[currentStatus] || 'sudah';

    // Update state lokal & memori storage secara instan
    if (santri) {
        if (!santri.status) santri.status = {};
        santri.status[bulan] = newStatus;
    }
    Storage.updateMatriksStatus(activePeriodeId, santriId, bulan, newStatus);

    // Update DOM seketika tanpa membangun ulang seluruh tabel & ikon (0ms lag)
    if (isCellEl) {
        cellOrStatus.dataset.status = newStatus;
        cellOrStatus.className = `status-cell status-${newStatus}`;
        cellOrStatus.textContent = newStatus === 'sudah' ? 'Sudah' : (newStatus === 'belum' ? 'Blom' : '-');

        const bulanOrder = getBulanOrder(matriksTipeBulan);
        const tarifMap = getEffectiveTarifMap();
        updateRowTunggakanUI(cellOrStatus.closest('tr'), santri, bulanOrder, tarifMap);
        updateMatriksFooterTunggakanUI(bulanOrder, tarifMap);
    } else {
        renderMatriksTable();
    }

    hitungCekFisik();
    renderProgressBar();
}

function tambahSantri() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    const inputNama = document.getElementById('input-nama-santri');
    const inputKamar = document.getElementById('input-kamar-santri');
    const nama = inputNama ? inputNama.value.trim() : '';
    const kamar = inputKamar ? inputKamar.value.trim() : '';

    if (!nama) {
        showToast('Nama santri wajib diisi', 'warning');
        return;
    }

    try {
        // Tambahkan santri khusus ke periode aktif ini dan periode berikutnya (periode lampau tetap utuh)
        const s = Storage.addSantri({ nama_santri: nama, kamar_kelas: kamar }, activePeriodeId);
        showToast(`Santri "${s.nama_santri}" berhasil ditambahkan ke periode aktif ini!`, 'success');
        inputNama.value = '';
        if (inputKamar) inputKamar.value = '';
        loadMatriks();
        loadDashboard();
        updateBoyongCountBadge();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// EDIT DATA & KELAS SANTRI
// ============================================================
function openEditSantriModal(id, focusField = 'kelas') {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    const santriList = Storage.getSantriByPeriode(activePeriodeId);
    let s = santriList.find(x => x.id === parseInt(id));
    if (!s) {
        const db = Storage.getData();
        s = (db.master_santri || []).find(x => x.id === parseInt(id));
    }
    if (!s) {
        showToast('Data santri tidak ditemukan!', 'error');
        return;
    }
    document.getElementById('edit-santri-id').value = s.id;
    document.getElementById('edit-santri-nama').value = s.nama_santri || '';
    document.getElementById('edit-santri-kelas').value = (s.kamar_kelas === 'Kamar Asrama' ? '' : s.kamar_kelas) || '';
    const ketInput = document.getElementById('edit-santri-keterangan');
    if (ketInput) ketInput.value = s.keterangan || '';
    openModal('modal-edit-santri');
    setTimeout(() => {
        const targetEl = focusField === 'keterangan'
            ? document.getElementById('edit-santri-keterangan')
            : document.getElementById('edit-santri-kelas');
        if (targetEl) targetEl.focus();
    }, 150);
}
window.openEditSantriModal = openEditSantriModal;

function setQuickKelas(val) {
    const kInput = document.getElementById('edit-santri-kelas');
    if (kInput) kInput.value = val;
}
window.setQuickKelas = setQuickKelas;

function setQuickKeterangan(val) {
    const ketInput = document.getElementById('edit-santri-keterangan');
    if (ketInput) ketInput.value = val;
}
window.setQuickKeterangan = setQuickKeterangan;

function simpanEditSantri() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header.', 'warning');
        return;
    }
    const id = parseInt(document.getElementById('edit-santri-id').value);
    const nama = (document.getElementById('edit-santri-nama').value || '').trim();
    const kelas = (document.getElementById('edit-santri-kelas').value || '').trim() || 'Kamar Asrama';
    const keterangan = (document.getElementById('edit-santri-keterangan')?.value || '').trim();

    if (!nama) {
        showToast('Nama santri wajib diisi!', 'warning');
        return;
    }

    Storage.updateSantri(id, { nama_santri: nama, kamar_kelas: kelas, keterangan }, activePeriodeId);
    closeModal('modal-edit-santri');
    showToast(`Data santri "${nama}" berhasil disimpan & diurutkan otomatis!`, 'success');

    // Re-render tampilan
    if (typeof loadMatriks === 'function') loadMatriks();
    if (typeof loadMasterSantriList === 'function') loadMasterSantriList();
    renderIcons();
}
window.simpanEditSantri = simpanEditSantri;

// ============================================================
// ATUR KELAS MASSAL (BANYAK SANTRI SEKALIGUS)
// ============================================================
let _akmSelectedIds = new Set();

function isBelumBerkelas(kamarKelas) {
    const k = String(kamarKelas || '').trim();
    return !k || k === 'Kamar Asrama' || k === '-' || k.toLowerCase() === 'belum diatur';
}

function openModalAturKelasMassal() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit untuk mengatur kelas.', 'warning');
        return;
    }
    _akmSelectedIds = new Set();
    const searchEl = document.getElementById('akm-search-input');
    const targetEl = document.getElementById('akm-target-kelas');
    const onlyUnassignedEl = document.getElementById('akm-only-unassigned');
    const selectAllEl = document.getElementById('akm-select-all');
    if (searchEl) searchEl.value = '';
    if (targetEl) targetEl.value = '';
    if (onlyUnassignedEl) onlyUnassignedEl.checked = true;
    if (selectAllEl) selectAllEl.checked = false;

    openModal('modal-atur-kelas-massal');
    renderAturKelasMassalList();
    renderIcons();
}

function setQuickKelasAKM(val) {
    const el = document.getElementById('akm-target-kelas');
    if (el) el.value = val;
}

function getAKMFilteredSantri() {
    const allList = Storage.getSantriByPeriode(activePeriodeId) || [];
    const q = (document.getElementById('akm-search-input')?.value || '').trim().toLowerCase();
    const onlyUnassigned = !!document.getElementById('akm-only-unassigned')?.checked;

    const unassignedCount = allList.filter(s => s.is_active === 1 && isBelumBerkelas(s.kamar_kelas)).length;
    const countBadge = document.getElementById('akm-unassigned-count');
    if (countBadge) countBadge.textContent = unassignedCount;

    return allList.filter(s => {
        if (onlyUnassigned && (s.is_active !== 1 || !isBelumBerkelas(s.kamar_kelas))) return false;
        if (q) {
            const matchName = (s.nama_santri || '').toLowerCase().includes(q);
            const matchClass = (s.kamar_kelas || '').toLowerCase().includes(q);
            if (!matchName && !matchClass) return false;
        }
        return true;
    });
}

function renderAturKelasMassalList() {
    const container = document.getElementById('akm-list-container');
    if (!container) return;

    const list = getAKMFilteredSantri();
    const selectAllEl = document.getElementById('akm-select-all');
    if (selectAllEl) {
        selectAllEl.checked = list.length > 0 && list.every(s => _akmSelectedIds.has(s.id));
    }
    updateAKMSelectedCountUI();

    if (list.length === 0) {
        container.innerHTML = `<p class="p-6 text-center text-xs text-slate-400">Tidak ada santri yang sesuai filter. (Centang atau hapus filter untuk melihat santri lain)</p>`;
        return;
    }

    container.innerHTML = list.map(s => {
        const checked = _akmSelectedIds.has(s.id) ? 'checked' : '';
        const belum = isBelumBerkelas(s.kamar_kelas);
        const kelasBadge = belum
            ? `<span class="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">Belum berkelas</span>`
            : `<span class="text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-medium">${escHtml(s.kamar_kelas)}</span>`;
        const boyongTag = s.is_active === 0 ? `<span class="badge-status-boyong ml-1">Boyong</span>` : '';

        return `<label class="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50 cursor-pointer select-none">
            <div class="flex items-center gap-2.5 min-w-0">
                <input type="checkbox" class="akm-row-cb w-4 h-4 rounded text-emerald-600 shrink-0" value="${s.id}" ${checked}
                    onchange="toggleSingleAKM(${s.id}, this.checked)">
                <span class="text-xs sm:text-sm font-medium text-slate-800 truncate">${escHtml(s.nama_santri)}</span>
                ${boyongTag}
            </div>
            <div class="shrink-0">${kelasBadge}</div>
        </label>`;
    }).join('');
}

function toggleSingleAKM(id, isChecked) {
    if (isChecked) _akmSelectedIds.add(id);
    else _akmSelectedIds.delete(id);

    const list = getAKMFilteredSantri();
    const selectAllEl = document.getElementById('akm-select-all');
    if (selectAllEl) {
        selectAllEl.checked = list.length > 0 && list.every(s => _akmSelectedIds.has(s.id));
    }
    updateAKMSelectedCountUI();
}

function togglePilihSemuaAKM(checked) {
    const list = getAKMFilteredSantri();
    list.forEach(s => {
        if (checked) _akmSelectedIds.add(s.id);
        else _akmSelectedIds.delete(s.id);
    });
    renderAturKelasMassalList();
}

function updateAKMSelectedCountUI() {
    const el = document.getElementById('akm-selected-count');
    if (el) el.textContent = _akmSelectedIds.size;
}

function simpanAturKelasMassal() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit untuk mengatur kelas.', 'warning');
        return;
    }
    const targetKelas = (document.getElementById('akm-target-kelas')?.value || '').trim();
    if (!targetKelas) {
        showToast('Pilih atau ketik kelas tujuan terlebih dahulu!', 'warning');
        return;
    }
    if (_akmSelectedIds.size === 0) {
        showToast('Centang minimal 1 santri yang ingin diatur kelasnya!', 'warning');
        return;
    }

    const ids = Array.from(_akmSelectedIds);
    const updatedCount = Storage.bulkUpdateKelas(ids, targetKelas, activePeriodeId);
    _akmSelectedIds.clear();

    const selectAllEl = document.getElementById('akm-select-all');
    if (selectAllEl) selectAllEl.checked = false;

    showToast(`Kelas "${targetKelas}" berhasil diterapkan ke ${updatedCount} santri!`, 'success');
    loadMatriks();
    if (typeof loadMasterSantriList === 'function') loadMasterSantriList();
    renderAturKelasMassalList();
}

// ============================================================
// PENGELOLAAN MASTER DATA SANTRI (PER-PERIODE)
// ============================================================
function openModalMasterSantri() {
    openModal('modal-master-santri');
    loadMasterSantriList();
}

function loadMasterSantriList() {
    allMasterSantri = Storage.getAllSantri(activePeriodeId);
    renderMasterSantriTable(allMasterSantri);
}

function renderMasterSantriTable(list) {
    const tbody = document.getElementById('ms-table-body');
    if (!tbody) return;

    const totalCount = allMasterSantri.length;
    const aktifCount = allMasterSantri.filter(s => s.is_active === 1).length;
    const boyongCount = totalCount - aktifCount;

    document.getElementById('ms-total-count').textContent = totalCount;
    document.getElementById('ms-aktif-count').textContent = aktifCount;
    document.getElementById('ms-boyong-count').textContent = boyongCount;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="p-4 text-center text-slate-400">Tidak ada santri pada periode ini</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((s, idx) => {
        const isAktif = (s.is_active === 1);
        const statusBadge = isAktif
            ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">Aktif</span>'
            : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700">Lulus / Boyong</span>';

        const toggleBtn = isAktif
            ? `<button class="px-2 py-1 text-[11px] rounded bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 font-medium" onclick="toggleStatusSantri(${s.id}, 0, '${escHtml(s.nama_santri)}')">Set Boyong</button>`
            : `<button class="px-2 py-1 text-[11px] rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-medium" onclick="toggleStatusSantri(${s.id}, 1, '${escHtml(s.nama_santri)}')">Aktifkan</button>`;

        const aksiCol = !Auth.isReadOnly() ? `
            <td class="p-2 text-center col-aksi">
                <div class="flex items-center justify-center gap-1">
                    <button class="p-1 text-blue-600 hover:text-blue-800 rounded hover:bg-blue-50 border border-blue-200" title="Edit Data & Kelas Santri" onclick="openEditSantriModal(${s.id})">
                        <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                    </button>
                    ${toggleBtn}
                    <button class="p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50" title="Hapus dari Periode Ini" onclick="konfirmasiHapusSantri(${s.id}, '${escHtml(s.nama_santri)}')">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </td>` : `<td class="p-2 text-center col-aksi text-slate-400">-</td>`;

        return `<tr class="${!isAktif ? 'bg-rose-50/50 opacity-80' : ''}">
            <td class="p-2 text-center text-slate-400">${idx + 1}</td>
            <td class="p-2 font-medium text-slate-800">${escHtml(s.nama_santri)}</td>
            <td class="p-2 text-slate-500">${escHtml(s.kamar_kelas || '-')}</td>
            <td class="p-2 text-center">${statusBadge}</td>
            ${aksiCol}
        </tr>`;
    }).join('');
    renderIcons();
}

function filterMasterSantriTable() {
    const q = (document.getElementById('ms-search-input')?.value || '').toLowerCase().trim();
    if (!q) {
        renderMasterSantriTable(allMasterSantri);
        return;
    }
    const filtered = allMasterSantri.filter(s =>
        s.nama_santri.toLowerCase().includes(q) ||
        (s.kamar_kelas && s.kamar_kelas.toLowerCase().includes(q))
    );
    renderMasterSantriTable(filtered);
}

function toggleStatusSantri(santriId, newActive, nama) {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    try {
        if (newActive === 0) {
            Storage.boyongSantri(santriId, 'Lulus / Boyong Pondok', activePeriodeId);
            showToast(`Santri "${nama}" telah dipindahkan ke Arsip Santri Boyong pada periode ini.`, 'info');
        } else {
            Storage.reaktivasiSantri(santriId, activePeriodeId);
            showToast(`Santri "${nama}" berhasil diaktifkan kembali!`, 'success');
        }
        loadMasterSantriList();
        loadMatriks();
        loadDashboard();
        updateBoyongCountBadge();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

// ============================================================
// ARSIP SANTRI BOYONG & REAKTIVASI (PER-PERIODE)
// ============================================================
function updateBoyongCountBadge() {
    try {
        const boyongList = Storage.getBoyongSantri(activePeriodeId);
        const badge = document.getElementById('badge-boyong-count');
        if (badge) badge.textContent = boyongList.length;
        const totalAb = document.getElementById('ab-count-total');
        if (totalAb) totalAb.textContent = boyongList.length;
    } catch (e) {}
}

function openModalArsipBoyong() {
    openModal('modal-arsip-boyong');
    loadArsipBoyongList();
}

function loadArsipBoyongList() {
    const list = Storage.getBoyongSantri(activePeriodeId);
    renderArsipBoyongTable(list);
}

function renderArsipBoyongTable(list) {
    const tbody = document.getElementById('ab-table-body');
    const countEl = document.getElementById('ab-count-total');
    if (countEl) countEl.textContent = list.length;
    if (!tbody) return;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-slate-400">Belum ada santri yang berstatus lulus atau boyong pada periode ini. Seluruh santri berstatus aktif mondok.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((s, idx) => {
        const tgl = s.tgl_boyong ? s.tgl_boyong : '-';
        const alasan = s.alasan_boyong || 'Lulus / Boyong Pondok';

        const aksiCol = !Auth.isReadOnly() ? `
            <td class="p-2.5 text-center col-aksi">
                <button class="px-2.5 py-1 text-xs rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-semibold flex items-center gap-1 mx-auto transition shadow-sm active:scale-95"
                        onclick="reaktivasiSantriDariArsip(${s.id}, '${escHtml(s.nama_santri)}')">
                    <i data-lucide="rotate-ccw" class="w-3.5 h-3.5 text-emerald-600"></i> Aktifkan Kembali
                </button>
            </td>` : `<td class="p-2.5 text-center text-slate-400 col-aksi">-</td>`;

        return `<tr>
            <td class="p-2.5 text-center text-slate-400 font-medium">${idx + 1}</td>
            <td class="p-2.5 font-bold text-slate-800">${escHtml(s.nama_santri)}</td>
            <td class="p-2.5 text-slate-600">${escHtml(s.kamar_kelas || '-')}</td>
            <td class="p-2.5 text-slate-500">
                <span class="font-medium text-slate-700 block">${escHtml(tgl)}</span>
                <span class="text-[10px] text-slate-400">${escHtml(alasan)}</span>
            </td>
            <td class="p-2.5 text-center">
                <span class="badge-status-boyong">Boyong</span>
            </td>
            ${aksiCol}
        </tr>`;
    }).join('');
    renderIcons();
}

function filterArsipBoyongTable() {
    const q = (document.getElementById('ab-search-input')?.value || '').toLowerCase().trim();
    const all = Storage.getBoyongSantri(activePeriodeId);
    if (!q) {
        renderArsipBoyongTable(all);
        return;
    }
    const filtered = all.filter(s =>
        s.nama_santri.toLowerCase().includes(q) ||
        (s.kamar_kelas && s.kamar_kelas.toLowerCase().includes(q))
    );
    renderArsipBoyongTable(filtered);
}

function reaktivasiSantriDariArsip(id, nama) {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    try {
        Storage.reaktivasiSantri(id, activePeriodeId);
        showToast(`Alhamdulillah! Santri "${nama}" berhasil diaktifkan kembali ke pondok!`, 'success');
        loadArsipBoyongList();
        loadMasterSantriList();
        loadMatriks();
        loadDashboard();
        updateBoyongCountBadge();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function konfirmasiHapusSantri(id, nama) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    document.getElementById('confirm-message').textContent = `Hapus santri "${nama}" dari periode aktif ini?`;
    const btn = document.getElementById('confirm-btn');
    btn.onclick = () => {
        try {
            Storage.deleteSantri(id, activePeriodeId);
            showToast('Santri berhasil dihapus dari periode ini', 'success');
            closeModal('modal-confirm');
            loadMasterSantriList();
            loadMatriks();
            loadDashboard();
            updateBoyongCountBadge();
        } catch (e) {
            showToast(e.message, 'error');
        }
    };
    openModal('modal-confirm');
    renderIcons();
}

// ============================================================
// KALKULATOR CEK FISIK / TARIF PER BULAN / COUNTDOWN TARGET KAS
// ============================================================
function populateCalcBulan() {
    const sel = document.getElementById('calc-bulan');
    if (!sel) return;
    const bulanOrder = getBulanOrder(matriksTipeBulan);

    const prevSelected = parseInt(sel.value, 10);
    const samePeriode = (_lastCalcPeriodeId === activePeriodeId);
    _lastCalcPeriodeId = activePeriodeId;

    sel.innerHTML = '';
    bulanOrder.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = getBulanNama(b);
        sel.appendChild(opt);
    });

    const curMonth = new Date().getMonth() + 1;
    if (samePeriode && bulanOrder.includes(prevSelected)) {
        sel.value = prevSelected;
    } else if (bulanOrder.includes(curMonth)) {
        sel.value = curMonth;
    } else if (bulanOrder.length > 0) {
        sel.value = bulanOrder[0];
    }
}

function syncCalcTarifInput() {
    const sel = document.getElementById('calc-bulan');
    const input = document.getElementById('calc-tarif');
    if (!sel || !input) return;

    const bulan = parseInt(sel.value, 10) || 1;
    const tarif = (_pendingTarifSave && _pendingTarifSave.periodeId === activePeriodeId && _pendingTarifSave.bulan === bulan)
        ? _pendingTarifSave.nominal
        : Storage.getTarifBulan(activePeriodeId, bulan);

    input.value = tarif;
}

function updateCalcBulanOptionLabel(bulan, nominal) {
    const thBadge = document.getElementById(`matriks-th-tarif-${bulan}`);
    if (thBadge) {
        thBadge.textContent = formatTarifMini(nominal);
    }
}

function flushPendingTarifSave() {
    if (_calcTarifSaveTimer) {
        clearTimeout(_calcTarifSaveTimer);
        _calcTarifSaveTimer = null;
    }
    if (_pendingTarifSave) {
        const { periodeId, bulan, nominal } = _pendingTarifSave;
        _pendingTarifSave = null;
        if (!Auth.isReadOnly() && periodeId) {
            Storage.setTarifBulan(periodeId, bulan, nominal);
        }
    }
}

function onCalcBulanChange() {
    flushPendingTarifSave();
    syncCalcTarifInput();
    hitungCekFisik();
}

function onCalcTarifChange(commitNow = false) {
    const sel = document.getElementById('calc-bulan');
    const input = document.getElementById('calc-tarif');
    if (!sel || !input) return;

    const bulan = parseInt(sel.value, 10) || 1;
    const rawStr = String(input.value || '').trim();
    const nominal = rawStr === '' ? 0 : Math.max(0, parseFloat(rawStr) || 0);

    if (Auth.isReadOnly()) {
        // Mode Pantau: kembalikan ke nilai tersimpan jika sempat berubah
        input.value = Storage.getTarifBulan(activePeriodeId, bulan);
        showToast('Kunci Tampilan aktif! Buka Mode Edit untuk mengubah tarif bulanan.', 'warning');
        return;
    }

    _pendingTarifSave = { periodeId: activePeriodeId, bulan, nominal };
    updateCalcBulanOptionLabel(bulan, nominal);
    hitungCekFisik(nominal);
    recalculateAllMatriksTunggakanUI();

    const curMonth = new Date().getMonth() + 1;
    if (bulan === curMonth) {
        renderProgressBar();
    }

    if (commitNow) {
        if (rawStr === '') input.value = 0;
        flushPendingTarifSave();
    } else {
        if (_calcTarifSaveTimer) clearTimeout(_calcTarifSaveTimer);
        _calcTarifSaveTimer = setTimeout(() => {
            flushPendingTarifSave();
        }, 300);
    }
}

function terapkanTarifSemuaBulan() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah tarif.', 'warning');
        return;
    }
    const input = document.getElementById('calc-tarif');
    const nominal = input ? Math.max(0, parseFloat(input.value) || 0) : DEFAULT_TARIF_KAS;
    if (_calcTarifSaveTimer) {
        clearTimeout(_calcTarifSaveTimer);
        _calcTarifSaveTimer = null;
    }
    _pendingTarifSave = null;

    Storage.setAllTarifBulan(activePeriodeId, nominal);
    for (let b = 1; b <= 12; b++) {
        updateCalcBulanOptionLabel(b, nominal);
    }
    recalculateAllMatriksTunggakanUI();
    hitungCekFisik(nominal);
    renderProgressBar();
    showToast(`Tarif ${formatRp(nominal)} berhasil diterapkan ke seluruh 12 bulan!`, 'success');
}

function hitungCekFisik(overrideTarif) {
    const selBulan = document.getElementById('calc-bulan');
    const inputTarif = document.getElementById('calc-tarif');
    if (!selBulan || !inputTarif) return;

    const bulan = parseInt(selBulan.value, 10) || 1;
    let tarif;
    if (typeof overrideTarif === 'number' && isFinite(overrideTarif)) {
        tarif = Math.max(0, overrideTarif);
    } else {
        const rawStr = String(inputTarif.value || '').trim();
        tarif = rawStr === ''
            ? Storage.getTarifBulan(activePeriodeId, bulan)
            : Math.max(0, parseFloat(rawStr) || 0);
    }

    // Santri aktif periode ini (santri boyong tidak masuk target & tunggakan)
    const activeSantri = (matriksData || []).filter(s => s.is_active === 1);
    const totalSantriAktif = activeSantri.length;

    let jmlSudah = 0;
    for (let i = 0; i < totalSantriAktif; i++) {
        const s = activeSantri[i];
        if (s.status && s.status[bulan] === 'sudah') jmlSudah++;
    }

    // Sistem countdown (pengurangan dari total):
    // Sisa Santri Belum Bayar = Total Santri Aktif Periode Ini - Jumlah Santri Aktif Berstatus Sudah
    const sisaBelum = Math.max(0, totalSantriAktif - jmlSudah);
    const targetAwal = totalSantriAktif * tarif;
    const terkumpul = jmlSudah * tarif;
    const targetKurang = sisaBelum * tarif;

    // Update UI Cek Fisik Countdown
    const elTotal = document.getElementById('calc-total-santri');
    const elSudah = document.getElementById('calc-jml-sudah');
    const elBelum = document.getElementById('calc-jml-belum');
    const elTargetAwal = document.getElementById('calc-target-awal');
    const elTargetKurang = document.getElementById('calc-target-kurang');
    const elTerkumpul = document.getElementById('calc-terkumpul');

    if (elTotal) elTotal.textContent = totalSantriAktif;
    if (elSudah) elSudah.textContent = jmlSudah;
    if (elBelum) elBelum.textContent = sisaBelum;
    if (elTargetAwal) elTargetAwal.textContent = formatRp(targetAwal);
    if (elTargetKurang) {
        if (sisaBelum === 0 && totalSantriAktif > 0) {
            elTargetKurang.innerHTML = 'Rp 0 <span class="text-xs font-bold text-emerald-600 block">(Lunas 100% 🎉)</span>';
        } else {
            elTargetKurang.textContent = formatRp(targetKurang);
        }
    }
    if (elTerkumpul) elTerkumpul.textContent = formatRp(terkumpul);

    // Fallback lama jika ada elemen yang membaca ID lama
    const elOldJml = document.getElementById('calc-jml');
    const elOldTarget = document.getElementById('calc-target');
    if (elOldJml) elOldJml.textContent = sisaBelum;
    if (elOldTarget) elOldTarget.textContent = formatRp(targetKurang);
}

// ============================================================
// BUKU KAS UMUM
// ============================================================
let bukukasSearchQuery = '';
let _bukukasSearchTimer = null;

function loadBukuKas() {
    if (!activePeriodeId) return;
    const bkResult = Storage.getBukuKas(activePeriodeId);
    bukukasData = bkResult.data;
    renderBukuKasTable();
}

function filterBukuKas() {
    const input = document.getElementById('bukukas-search-input');
    const clearBtn = document.getElementById('btn-clear-search-bukukas');
    bukukasSearchQuery = (input?.value || '').trim().toLowerCase();
    if (clearBtn) {
        clearBtn.style.display = bukukasSearchQuery ? 'inline-flex' : 'none';
    }
    if (_bukukasSearchTimer) clearTimeout(_bukukasSearchTimer);
    _bukukasSearchTimer = setTimeout(() => {
        _bukukasSearchTimer = null;
        renderBukuKasTable();
    }, 90);
}

function clearBukuKasSearch() {
    if (_bukukasSearchTimer) {
        clearTimeout(_bukukasSearchTimer);
        _bukukasSearchTimer = null;
    }
    const input = document.getElementById('bukukas-search-input');
    if (input) input.value = '';
    const clearBtn = document.getElementById('btn-clear-search-bukukas');
    if (clearBtn) clearBtn.style.display = 'none';
    bukukasSearchQuery = '';
    renderBukuKasTable();
    if (input) input.focus();
}

function renderBukuKasTable() {
    const tbody = document.getElementById('bukukas-tbody');
    const cardsContainer = document.getElementById('bukukas-cards');
    const countDisplay = document.getElementById('bukukas-count-display');
    const isReadOnly = Auth.isReadOnly();
    const colCount = isReadOnly ? 8 : 9;

    if (bukukasData.length === 0) {
        if (countDisplay) countDisplay.textContent = '0';
        tbody.innerHTML = `<tr><td colspan="${colCount}" class="py-8 text-center text-slate-400 text-sm">Belum ada transaksi di Buku Kas.</td></tr>`;
        if (cardsContainer) cardsContainer.innerHTML = `<p class="text-center text-slate-400 text-sm py-6">Belum ada transaksi di Buku Kas.</p>`;
        return;
    }

    // Hitung saldo berjalan secara kronologis dari seluruh transaksi terlebih dahulu agar hasil pencarian tetap menampilkan saldo riil
    let saldo = 0;
    const withSaldo = bukukasData.map((row, idx) => {
        saldo += (parseFloat(row.debit) || 0) - (parseFloat(row.kredit) || 0);
        return { row, nomorAsli: idx + 1, saldo };
    });

    const displayList = bukukasSearchQuery
        ? withSaldo.filter(({ row }) =>
            (row.nama_barang && row.nama_barang.toLowerCase().includes(bukukasSearchQuery)) ||
            (row.keterangan && row.keterangan.toLowerCase().includes(bukukasSearchQuery)) ||
            (row.bukti && row.bukti.toLowerCase().includes(bukukasSearchQuery)) ||
            (row.tanggal && row.tanggal.toLowerCase().includes(bukukasSearchQuery)) ||
            formatHariTanggal(row.tanggal).toLowerCase().includes(bukukasSearchQuery)
        )
        : withSaldo;

    if (countDisplay) countDisplay.textContent = displayList.length;

    if (displayList.length === 0) {
        const msg = `Tidak ada transaksi yang cocok dengan kata kunci "${escHtml(bukukasSearchQuery)}".`;
        tbody.innerHTML = `<tr><td colspan="${colCount}" class="py-8 text-center text-slate-400 text-sm">${msg}</td></tr>`;
        if (cardsContainer) cardsContainer.innerHTML = `<p class="text-center text-slate-400 text-sm py-6">${msg}</p>`;
        return;
    }

    let html = '';
    let cardHtml = '';
    displayList.forEach(({ row, nomorAsli, saldo: rowSaldo }) => {
        // === Desktop Table Row ===
        html += `<tr>
            <td class="text-center">${nomorAsli}</td>
            <td class="text-center text-xs font-medium text-slate-600">${formatHariTanggal(row.tanggal)}</td>
            <td class="text-left font-medium text-slate-800">${escHtml(row.nama_barang || '')}</td>
            <td class="text-left text-slate-500 text-xs">${escHtml(row.keterangan || '')}</td>
            <td class="col-debit text-right font-semibold">${row.debit > 0 ? formatRp(row.debit) : ''}</td>
            <td class="col-kredit text-right font-semibold">${row.kredit > 0 ? formatRp(row.kredit) : ''}</td>
            <td class="col-saldo text-right font-bold">${formatRp(rowSaldo)}</td>
            <td class="text-center text-xs text-slate-500">${escHtml(row.bukti || '-')}</td>
            ${!isReadOnly ? `
            <td class="text-center col-aksi">
                <div class="flex items-center justify-center gap-1">
                    <button class="btn-success p-1" title="Edit Baris" onclick="openEditBukuKas(${row.id})"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
                    <button class="btn-danger p-1" title="Hapus Baris" onclick="konfirmasiHapusBK(${row.id})"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
            </td>` : ''}
        </tr>`;

        // === Mobile Card ===
        const isDebit = row.debit > 0;
        const isKredit = row.kredit > 0;
        const borderColor = isDebit ? 'border-l-emerald-400' : (isKredit ? 'border-l-rose-400' : 'border-l-slate-300');
        cardHtml += `<div class="mobile-card-bk border-l-4 ${borderColor}">
            <div class="flex items-start justify-between gap-2">
                <div class="min-w-0 flex-1">
                    <p class="font-semibold text-slate-800 text-xs truncate">${escHtml(row.nama_barang || '-')}</p>
                    <p class="text-[10px] text-slate-400 leading-snug">${formatHariTanggal(row.tanggal)}${row.keterangan ? ' · ' + escHtml(row.keterangan) : ''}${row.bukti && row.bukti !== '-' ? ' · ' + escHtml(row.bukti) : ''}</p>
                </div>
                <div class="text-right shrink-0">
                    ${isDebit ? `<p class="text-[11px] font-bold text-emerald-600">+${formatRp(row.debit)}</p>` : ''}
                    ${isKredit ? `<p class="text-[11px] font-bold text-rose-600">-${formatRp(row.kredit)}</p>` : ''}
                    <p class="text-[10px] text-slate-400 font-medium">Saldo: ${formatRp(rowSaldo)}</p>
                </div>
            </div>
            ${!isReadOnly ? `<div class="flex items-center gap-1.5 mt-1 pt-1 border-t border-slate-100">
                <button class="btn-success px-2 py-0.5 text-[11px] flex items-center gap-1 rounded" onclick="openEditBukuKas(${row.id})"><i data-lucide="edit-3" class="w-3 h-3"></i> Edit</button>
                <button class="btn-danger px-2 py-0.5 text-[11px] flex items-center gap-1 rounded" onclick="konfirmasiHapusBK(${row.id})"><i data-lucide="trash-2" class="w-3 h-3"></i> Hapus</button>
            </div>` : ''}
        </div>`;
    });
    tbody.innerHTML = html;
    if (cardsContainer) cardsContainer.innerHTML = cardHtml;
    renderIcons();
}

function tambahBukuKas() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    const tanggal = document.getElementById('bk-tanggal').value;
    const nama    = document.getElementById('bk-nama').value.trim();
    const ket     = document.getElementById('bk-ket').value.trim();
    const debit   = parseFloat(document.getElementById('bk-debit').value) || 0;
    const kredit  = parseFloat(document.getElementById('bk-kredit').value) || 0;
    const bukti   = document.getElementById('bk-bukti').value.trim();

    if (!nama && debit === 0 && kredit === 0) {
        showToast('Isi minimal nama barang dan jumlah debit atau kredit', 'warning');
        return;
    }

    try {
        Storage.addBukuKas({
            periode_id: activePeriodeId,
            tanggal,
            nama_barang: nama,
            keterangan: ket,
            debit,
            kredit,
            bukti
        });
        showToast('Transaksi berhasil ditambahkan', 'success');
        document.getElementById('bk-tanggal').value = '';
        document.getElementById('bk-nama').value = '';
        document.getElementById('bk-ket').value = '';
        document.getElementById('bk-debit').value = '';
        document.getElementById('bk-kredit').value = '';
        document.getElementById('bk-bukti').value = '';
        loadBukuKas();
        loadDashboard();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function openEditBukuKas(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const row = bukukasData.find(r => r.id === parseInt(id));
    if (!row) return;
    document.getElementById('edit-bk-id').value = row.id;
    document.getElementById('edit-bk-tanggal').value = row.tanggal || '';
    document.getElementById('edit-bk-nama').value = row.nama_barang || '';
    document.getElementById('edit-bk-ket').value = row.keterangan || '';
    document.getElementById('edit-bk-debit').value = row.debit || 0;
    document.getElementById('edit-bk-kredit').value = row.kredit || 0;
    document.getElementById('edit-bk-bukti').value = row.bukti || '';
    openModal('modal-edit-bk');
}

function simpanEditBukuKas() {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const id      = document.getElementById('edit-bk-id').value;
    const tanggal = document.getElementById('edit-bk-tanggal').value;
    const nama    = document.getElementById('edit-bk-nama').value.trim();
    const ket     = document.getElementById('edit-bk-ket').value.trim();
    const debit   = parseFloat(document.getElementById('edit-bk-debit').value) || 0;
    const kredit  = parseFloat(document.getElementById('edit-bk-kredit').value) || 0;
    const bukti   = document.getElementById('edit-bk-bukti').value.trim();

    try {
        Storage.updateBukuKas({
            id: parseInt(id),
            tanggal,
            nama_barang: nama,
            keterangan: ket,
            debit,
            kredit,
            bukti
        });
        showToast('Data baris berhasil diperbarui', 'success');
        closeModal('modal-edit-bk');
        loadBukuKas();
        loadDashboard();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function konfirmasiHapusBK(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    document.getElementById('confirm-message').textContent = 'Hapus baris buku kas ini? Data yang terhapus tidak dapat dikembalikan.';
    const btn = document.getElementById('confirm-btn');
    btn.onclick = () => {
        try {
            Storage.deleteBukuKas(id);
            showToast('Baris transaksi berhasil dihapus', 'success');
            closeModal('modal-confirm');
            loadBukuKas();
            loadDashboard();
        } catch (e) {
            showToast(e.message, 'error');
        }
    };
    openModal('modal-confirm');
    renderIcons();
}

// ============================================================
// PINJAMAN / KASBON
// ============================================================
function loadPinjaman() {
    if (!activePeriodeId) return;
    const pjResult = Storage.getPinjaman(activePeriodeId);
    pinjamanData = pjResult.data;
    renderPinjamanTable();
    if (typeof refreshTugasBadgesAndNotif === 'function') refreshTugasBadgesAndNotif(false);
}

function renderPinjamanTable() {
    const tbody = document.getElementById('pinjaman-tbody');
    const cardsContainer = document.getElementById('pinjaman-cards');
    const colCount = Auth.isReadOnly() ? 9 : 10;
    if (pinjamanData.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${colCount}" class="py-8 text-center text-slate-400 text-sm">Belum ada catatan pinjaman pada periode ini.</td></tr>`;
        if (cardsContainer) cardsContainer.innerHTML = `<p class="text-center text-slate-400 text-sm py-6">Belum ada catatan pinjaman pada periode ini.</p>`;
        return;
    }

    let html = '';
    let cardHtml = '';
    pinjamanData.forEach((row, idx) => {
        const sisa = row.total_ambil - row.total_kembali;
        const lunas = sisa <= 0;
        const badgeHTML = lunas
            ? '<span class="badge-lunas">✓ Lunas</span>'
            : `<span class="badge-kurang">Kurang ${formatRp(sisa)}</span>`;

        // === Desktop Table Row ===
        html += `<tr>
            <td class="text-center">${idx + 1}</td>
            <td class="text-sm text-center">${formatTanggalShort(row.tanggal)}</td>
            <td class="text-left font-semibold text-slate-800">${escHtml(row.nama_peminjam)}</td>
            <td class="text-left text-xs text-slate-500">${escHtml(row.keperluan || '-')}</td>
            <td class="font-semibold text-right">${formatRp(row.total_ambil)}</td>
            <td class="font-semibold text-green-600 text-right">${formatRp(row.total_kembali)}</td>
            <td class="text-sm text-center">${formatTanggalShort(row.tgl_kembali)}</td>
            <td class="text-xs text-slate-500 text-center">${escHtml(row.tanda_bukti || '-')}</td>
            <td class="text-center">${badgeHTML}</td>
            ${!Auth.isReadOnly() ? `
            <td class="text-center col-aksi">
                <div class="flex items-center justify-center gap-1">
                    ${!lunas ? `<button class="btn-success px-2 py-1 text-xs flex items-center gap-1" onclick="openCicilModal(${row.id})"><i data-lucide="banknote" class="w-3.5 h-3.5"></i> Cicil</button>` : ''}
                    <button class="p-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition" title="Edit Pinjaman" onclick="openEditPinjamanModal(${row.id})"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
                    <button class="btn-danger p-1" title="Hapus Pinjaman" onclick="konfirmasiHapusPinjaman(${row.id})"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
            </td>` : ''}
        </tr>`;

        // === Mobile Card ===
        const statusBorder = lunas ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-200 bg-amber-50/40';
        cardHtml += `<div class="mobile-card ${statusBorder}">
            <div class="flex items-start justify-between gap-2 mb-1.5">
                <div class="min-w-0">
                    <p class="font-bold text-slate-800 text-xs truncate">${escHtml(row.nama_peminjam)}</p>
                    <p class="text-[10px] text-slate-500">${escHtml(row.keperluan || '-')}</p>
                </div>
                <div class="shrink-0">${badgeHTML}</div>
            </div>
            <div class="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] mb-1.5">
                <div><span class="text-slate-400">Tanggal:</span> <span class="font-medium text-slate-700">${formatTanggalShort(row.tanggal)}</span></div>
                <div><span class="text-slate-400">Ambil:</span> <span class="font-bold text-slate-800">${formatRp(row.total_ambil)}</span></div>
                <div><span class="text-slate-400">Kembali:</span> <span class="font-bold text-emerald-600">${formatRp(row.total_kembali)}</span></div>
                <div><span class="text-slate-400">Tgl Kembali:</span> <span class="font-medium text-slate-700">${formatTanggalShort(row.tgl_kembali)}</span></div>
                ${row.tanda_bukti && row.tanda_bukti !== '-' ? `<div class="col-span-2"><span class="text-slate-400">Bukti:</span> <span class="font-medium">${escHtml(row.tanda_bukti)}</span></div>` : ''}
            </div>
            ${!Auth.isReadOnly() ? `<div class="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                ${!lunas ? `<button class="btn-success px-2.5 py-1 text-[11px] flex items-center gap-1 rounded-md" onclick="openCicilModal(${row.id})"><i data-lucide="banknote" class="w-3 h-3"></i> Cicil</button>` : ''}
                <button class="px-2.5 py-1 text-[11px] flex items-center gap-1 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 font-medium" onclick="openEditPinjamanModal(${row.id})"><i data-lucide="edit-3" class="w-3 h-3"></i> Edit</button>
                <button class="btn-danger px-2.5 py-1 text-[11px] flex items-center gap-1 rounded-md" onclick="konfirmasiHapusPinjaman(${row.id})"><i data-lucide="trash-2" class="w-3 h-3"></i> Hapus</button>
            </div>` : ''}
        </div>`;
    });
    tbody.innerHTML = html;
    if (cardsContainer) cardsContainer.innerHTML = cardHtml;
    renderIcons();
}

function tambahPinjaman() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mengubah data.', 'warning');
        return;
    }
    const tanggal   = document.getElementById('pj-tanggal').value;
    const nama      = document.getElementById('pj-nama').value.trim();
    const keperluan = document.getElementById('pj-keperluan').value.trim();
    const jumlah    = parseFloat(document.getElementById('pj-jumlah').value) || 0;
    const bukti     = document.getElementById('pj-bukti').value.trim();

    if (!nama || jumlah <= 0) {
        showToast('Nama dan nominal pinjaman wajib diisi', 'warning');
        return;
    }

    try {
        Storage.addPinjaman({
            periode_id: activePeriodeId,
            tanggal,
            nama_peminjam: nama,
            keperluan,
            total_ambil: jumlah,
            tanda_bukti: bukti
        });
        showToast('Pinjaman berhasil dicatat & otomatis masuk ke Buku Kas (Kredit)', 'success');
        document.getElementById('pj-tanggal').value = '';
        document.getElementById('pj-nama').value = '';
        document.getElementById('pj-keperluan').value = '';
        document.getElementById('pj-jumlah').value = '';
        document.getElementById('pj-bukti').value = '';
        loadPinjaman();
        loadBukuKas();
        loadDashboard();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function openEditPinjamanModal(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const row = pinjamanData.find(r => r.id === parseInt(id));
    if (!row) return;
    document.getElementById('edit-pj-id').value = row.id;
    document.getElementById('edit-pj-tanggal').value = row.tanggal || '';
    document.getElementById('edit-pj-nama').value = row.nama_peminjam || '';
    document.getElementById('edit-pj-keperluan').value = row.keperluan || '';
    document.getElementById('edit-pj-jumlah').value = row.total_ambil || 0;
    document.getElementById('edit-pj-bukti').value = row.tanda_bukti || '';
    openModal('modal-edit-pj');
}

function simpanEditPinjaman() {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const id = document.getElementById('edit-pj-id').value;
    const tanggal = document.getElementById('edit-pj-tanggal').value;
    const nama = (document.getElementById('edit-pj-nama').value || '').trim();
    const keperluan = (document.getElementById('edit-pj-keperluan').value || '').trim();
    const jumlah = parseFloat(document.getElementById('edit-pj-jumlah').value) || 0;
    const bukti = (document.getElementById('edit-pj-bukti').value || '').trim();

    if (!nama || jumlah <= 0) {
        showToast('Nama dan nominal pinjaman wajib diisi', 'warning');
        return;
    }

    try {
        Storage.updatePinjaman({
            id: parseInt(id),
            tanggal,
            nama_peminjam: nama,
            keperluan,
            total_ambil: jumlah,
            tanda_bukti: bukti
        });
        showToast('Catatan pinjaman berhasil diperbarui & disinkronkan ke Buku Kas', 'success');
        closeModal('modal-edit-pj');
        loadPinjaman();
        loadBukuKas();
        loadDashboard();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function openCicilModal(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const row = pinjamanData.find(r => r.id === parseInt(id));
    if (!row) return;
    const sisa = row.total_ambil - row.total_kembali;
    currentCicilSisa = sisa;
    document.getElementById('cicil-id').value = row.id;
    document.getElementById('cicil-nama').textContent = row.nama_peminjam;
    document.getElementById('cicil-sisa').textContent = formatRp(sisa);
    document.getElementById('cicil-jumlah').value = '';
    document.getElementById('cicil-jumlah').max = sisa;
    document.getElementById('cicil-jumlah').placeholder = 'Maksimal: ' + formatRp(sisa);
    document.getElementById('cicil-tanggal').value = new Date().toISOString().split('T')[0];
    openModal('modal-cicil');
}

function setLunasiPenuh() {
    if (currentCicilSisa > 0) {
        document.getElementById('cicil-jumlah').value = currentCicilSisa;
    }
}

function prosesCicilan() {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    const id     = document.getElementById('cicil-id').value;
    const jumlah = parseFloat(document.getElementById('cicil-jumlah').value) || 0;
    const tgl    = document.getElementById('cicil-tanggal').value;

    if (jumlah <= 0) {
        showToast('Jumlah bayar harus lebih dari 0', 'warning');
        return;
    }

    try {
        const res = Storage.cicilPinjaman(id, jumlah, tgl);
        const extraMsg = res.syncedFutureCount > 0 ? ' & saldo awal tahun ajaran berikutnya otomatis diperbarui!' : '';
        showToast((res.lunas ? 'Pinjaman telah LUNAS & pengembalian otomatis masuk ke Buku Kas (Debit)' : 'Pengembalian pinjaman berhasil dicatat & masuk ke Buku Kas (Debit)') + extraMsg, res.lunas ? 'success' : 'info');
        closeModal('modal-cicil');
        loadPinjaman();
        loadBukuKas();
        loadDashboard();
    } catch (e) {
        showToast(e.message, 'error');
    }
}

function konfirmasiHapusPinjaman(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    document.getElementById('confirm-message').textContent = 'Hapus catatan pinjaman ini? (Catatan terkait di Buku Kas juga akan dihapus)';
    const btn = document.getElementById('confirm-btn');
    btn.onclick = () => {
        try {
            Storage.deletePinjaman(id);
            showToast('Pinjaman berhasil dihapus', 'success');
            closeModal('modal-confirm');
            loadPinjaman();
            loadBukuKas();
            loadDashboard();
        } catch (e) {
            showToast(e.message, 'error');
        }
    };
    openModal('modal-confirm');
    renderIcons();
}

// ============================================================
// CETAK LPJ (LAPORAN PERTANGGUNGJAWABAN)
// ============================================================
function openModalCetakLPJ() {
    const container = document.getElementById('cetak-content');
    const selPeriode = document.getElementById('periode-select');
    const periodeNama = (selPeriode && selPeriode.selectedOptions && selPeriode.selectedOptions[0]) 
        ? selPeriode.selectedOptions[0].textContent 
        : 'Periode Aktif';

    const bkResult = Storage.getBukuKas(activePeriodeId);
    const pjResult = Storage.getPinjaman(activePeriodeId);

    // Hitung saldo berjalan untuk cetak
    let saldoBerjalan = 0;
    const bkRows = bkResult.data.map((r, i) => {
        saldoBerjalan += (parseFloat(r.debit) || 0) - (parseFloat(r.kredit) || 0);
        return `<tr>
            <td style="text-align:center">${i+1}</td>
            <td class="print-nowrap" style="text-align:center">${formatHariTanggal(r.tanggal)}</td>
            <td>${escHtml(r.nama_barang || '')}</td>
            <td>${escHtml(r.keterangan || '-')}</td>
            <td class="print-nowrap" style="text-align:right; color:#15803d">${r.debit > 0 ? formatRp(r.debit) : '-'}</td>
            <td class="print-nowrap" style="text-align:right; color:#b91c1c">${r.kredit > 0 ? formatRp(r.kredit) : '-'}</td>
            <td class="print-nowrap" style="text-align:right; font-weight:700">${formatRp(saldoBerjalan)}</td>
        </tr>`;
    }).join('');

    const totalDebit = bkResult.total_debit;
    const totalKredit = bkResult.total_kredit;
    const saldoAkhir = totalDebit - totalKredit;

    // Pinjaman belum lunas
    const pjBelumLunas = pjResult.data.filter(p => p.total_kembali < p.total_ambil);
    let pjTotalAmbil = 0;
    let pjTotalKembali = 0;
    let pjTotalSisa = 0;
    const pjRows = pjBelumLunas.map((p, i) => {
        const sisa = p.total_ambil - p.total_kembali;
        pjTotalAmbil += (parseFloat(p.total_ambil) || 0);
        pjTotalKembali += (parseFloat(p.total_kembali) || 0);
        pjTotalSisa += sisa;
        return `<tr>
            <td style="text-align:center">${i+1}</td>
            <td>${escHtml(p.nama_peminjam)}</td>
            <td>${escHtml(p.keperluan || '-')}</td>
            <td class="print-nowrap" style="text-align:right">${formatRp(p.total_ambil)}</td>
            <td class="print-nowrap" style="text-align:right">${formatRp(p.total_kembali)}</td>
            <td class="print-nowrap" style="text-align:right; font-weight:bold; color:#dc2626">${formatRp(sisa)}</td>
        </tr>`;
    }).join('');

    const today = new Date();
    const tglCetak = formatTanggal(today.toISOString().split('T')[0]);
    const user = Auth.getCurrentUser();

    container.innerHTML = `
        <div class="print-kop">
            <h2 style="font-size: 1.25rem; font-weight: 800; letter-spacing: 0.03em; margin-bottom: 0.2rem; color: #0f172a; text-transform: uppercase;">
                Laporan Pertanggungjawaban (LPJ) Kas
            </h2>
            <h3 style="font-size: 0.98rem; font-weight: 600; color: #334155;">E-Bendahara — Kas Asrama &amp; Pondok</h3>
            <p style="font-size: 0.85rem; color: #475569; margin-top: 0.15rem;">
                Periode: <strong>${escHtml(periodeNama)}</strong> &nbsp;|&nbsp; Dicetak: ${tglCetak}
            </p>
        </div>

        <h4 class="print-section-title">A. Buku Kas Umum</h4>
        <div class="print-table-wrap">
            <table class="print-table">
                <thead>
                    <tr>
                        <th style="width:42px">No</th>
                        <th style="width:120px">Tanggal</th>
                        <th>Nama Barang / Uraian</th>
                        <th>Keterangan</th>
                        <th style="width:115px">Debit (Masuk)</th>
                        <th style="width:115px">Kredit (Keluar)</th>
                        <th style="width:120px">Saldo</th>
                    </tr>
                </thead>
                <tbody>
                    ${bkRows || '<tr><td colspan="7" style="text-align:center; padding:12px">Tidak ada transaksi</td></tr>'}
                    <tr class="print-total-row">
                        <td colspan="4" style="text-align:right">TOTAL KESELURUHAN</td>
                        <td class="print-nowrap" style="text-align:right; color:#15803d">${formatRp(totalDebit)}</td>
                        <td class="print-nowrap" style="text-align:right; color:#b91c1c">${formatRp(totalKredit)}</td>
                        <td class="print-nowrap" style="text-align:right; color:#1e40af">${formatRp(saldoAkhir)}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        ${pjBelumLunas.length > 0 ? `
        <h4 class="print-section-title">B. Rekapitulasi Pinjaman Belum Lunas</h4>
        <div class="print-table-wrap">
            <table class="print-table">
                <thead>
                    <tr>
                        <th style="width:42px">No</th>
                        <th>Nama Peminjam</th>
                        <th>Keperluan</th>
                        <th style="width:115px">Total Ambil</th>
                        <th style="width:115px">Sudah Kembali</th>
                        <th style="width:120px">Sisa Hutang</th>
                    </tr>
                </thead>
                <tbody>
                    ${pjRows}
                    <tr class="print-total-row">
                        <td colspan="3" style="text-align:right">TOTAL PINJAMAN BELUM LUNAS</td>
                        <td class="print-nowrap" style="text-align:right">${formatRp(pjTotalAmbil)}</td>
                        <td class="print-nowrap" style="text-align:right">${formatRp(pjTotalKembali)}</td>
                        <td class="print-nowrap" style="text-align:right; color:#dc2626">${formatRp(pjTotalSisa)}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        ` : ''}

        <div class="ttd-section" style="margin-top: 2.25rem;">
            <p style="text-align:right; font-size: 0.85rem; margin-bottom: 1.5rem; color: #334155;">
                Dilaporkan pada: <strong>${tglCetak}</strong>
            </p>
            <div class="flex flex-col sm:flex-row print:flex-row justify-between gap-6 px-2 sm:px-8">
                <div class="ttd-box" style="text-align:center;">
                    <p style="font-weight: 600; margin-bottom: 0.25rem; font-size: 0.9rem;">Mengetahui,<br>Pembina Asrama &amp; Pondok</p>
                    <div style="height: 64px;"></div>
                    <div style="border-top: 1px solid #333; display: inline-block; min-width: 170px; padding-top: 4px;">
                        <p style="font-size: 0.85rem;">( ________________________ )</p>
                    </div>
                </div>
                <div class="ttd-box" style="text-align:center;">
                    <p style="font-weight: 600; margin-bottom: 0.25rem; font-size: 0.9rem;">Dibuat oleh,<br>Bendahara</p>
                    <div style="height: 64px;"></div>
                    <div style="border-top: 1px solid #333; display: inline-block; min-width: 170px; padding-top: 4px;">
                        <p style="font-size: 0.85rem;">( ${escHtml(user ? user.nama : 'Bendahara')} )</p>
                    </div>
                </div>
            </div>
        </div>
    `;

    openModal('modal-cetak');
}

// ============================================================
// BACKUP & RESTORE JSON
// ============================================================
function openModalBackup() {
    openModal('modal-backup');
}

function eksporDataJSON() {
    try {
        Storage.exportBackupJSON();
        showToast('Cadangan data JSON berhasil diunduh!', 'success');
    } catch (e) {
        showToast('Gagal ekspor data: ' + e.message, 'error');
    }
}

function imporDataJSON(e) {
    if (!Auth.isBendaharaUtama()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk memulihkan cadangan data.', 'warning');
        if (e && e.target) e.target.value = '';
        return;
    }
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const content = event.target.result;
            Storage.importBackupJSON(content);
            showToast('Data berhasil dipulihkan dari file JSON!', 'success');
            closeModal('modal-backup');
            // Refresh seluruh state & UI
            loadPeriode();
            Auth.applyUIPermissions();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            e.target.value = '';
        }
    };
    reader.readAsText(file);
}

function resetDataKeAwal() {
    if (!Auth.isBendaharaUtama()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN (1234) di header untuk mereset database.', 'warning');
        return;
    }
    document.getElementById('confirm-message').textContent = 'PERINGATAN: Apakah Anda yakin ingin mereset seluruh data kembali ke setelan pabrik? Seluruh perubahan baru akan hilang.';
    const btn = document.getElementById('confirm-btn');
    btn.onclick = () => {
        Storage.resetToDefault();
        showToast('Database berhasil direset ke data awal!', 'success');
        closeModal('modal-confirm');
        closeModal('modal-backup');
        loadPeriode();
    };
    openModal('modal-confirm');
    renderIcons();
}

// ============================================================
// UTILITY: Escape HTML
// ============================================================
function escHtml(str) {
    if (!str && str !== 0) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ============================================================
// PENGATURAN CLOUD SYNC (api.npoint.io)
// ============================================================
function openModalCloudSync() {
    openModal('modal-cloud-sync');
    if (typeof CloudSync !== 'undefined') {
        const input = document.getElementById('cs-binId');
        if (input) {
            input.value = CloudSync.binId || '';
        }
        CloudSync.updateUIStatusBadge();
    }
    renderIcons();
}

async function simpanCloudSync() {
    const input = document.getElementById('cs-binId');
    const val = input ? input.value.trim() : '';

    if (!val) {
        showToast('Masukkan Kode Bin atau Database URL terlebih dahulu!', 'warning');
        return;
    }

    try {
        if (typeof CloudSync !== 'undefined') {
            const cloudData = await CloudSync.saveBinId(val);
            if (cloudData) {
                showToast('Cloud terhubung dan data dari cloud berhasil dimuat!', 'success');
                if (typeof renderCurrentTab === 'function') renderCurrentTab();
            } else {
                const localData = Storage.getData();
                const pushOk = await CloudSync.pushToCloud(localData, true);
                if (pushOk) {
                    showToast('Cloud terhubung! Data lokal berhasil diunggah ke cloud.', 'success');
                } else {
                    showToast('Terhubung, namun unggah gagal: ' + CloudSync.statusMessage, 'warning');
                }
            }
            CloudSync.startAutoSync();
            closeModal('modal-cloud-sync');
        }
    } catch (e) {
        showToast('Gagal menghubungkan: ' + e.message, 'error');
    }
}

async function salinLinkSinkron() {
    if (typeof CloudSync !== 'undefined') {
        await CloudSync.copySyncLink();
    }
}

async function useOfflineMode() {
    if (typeof CloudSync !== 'undefined') {
        CloudSync.disconnect();
        showToast('Beralih ke mode offline (localStorage + IndexedDB). Data tetap aman di browser ini.', 'info');
        closeModal('modal-cloud-sync');
    }
}

async function resetCloudToDefault() {
    if (typeof CloudSync !== 'undefined' && CloudSync.resetToDefault) {
        await CloudSync.resetToDefault();
        showToast('Database Cloud dihubungkan kembali ke server utama!', 'success');
        if (typeof renderCurrentTab === 'function') renderCurrentTab();
        closeModal('modal-cloud-sync');
    }
}
window.resetCloudToDefault = resetCloudToDefault;

async function syncLocalToCloudNow() {
    if (typeof CloudSync !== 'undefined') {
        if (typeof flushPendingTarifSave === 'function') flushPendingTarifSave();
        showToast('Memeriksa & menyinkronkan data cloud...', 'info');
        if (CloudSync.hasPendingPush || CloudSync._pushTimer) {
            if (CloudSync._pushTimer) {
                clearTimeout(CloudSync._pushTimer);
                CloudSync._pushTimer = null;
            }
            const pushed = await CloudSync.pushToCloud(Storage.getData(), true);
            if (pushed) {
                showToast('Perubahan lokal berhasil disinkronkan ke Cloud Firebase!', 'success');
                return;
            }
        }
        const pulled = await CloudSync.pullFromCloud(true);
        if (pulled) {
            showToast('Data terbaru dari Cloud Firebase berhasil dimuat!', 'success');
        } else if (CloudSync.status === 'connected') {
            showToast('Data lokal sudah sinkron dengan Cloud Firebase!', 'success');
        } else {
            showToast('Status: ' + CloudSync.statusMessage, 'warning');
        }
    }
}

// ============================================================
// AUTO REALTIME SYNC LISTENER
// ============================================================
Storage.subscribe(() => {
    // Abaikan jika halaman belum menyelesaikan inisialisasi periode pertama
    if (!activePeriodeId) return;

    // 1. Terapkan hak akses & status gembok yang tersinkron dari cloud
    if (typeof Auth !== 'undefined' && Auth.applyUIPermissions) {
        Auth.applyUIPermissions();
    }

    // 2. Refresh dropdown periode jika ada penambahan/perubahan periode dari perangkat lain
    if (typeof Storage !== 'undefined' && typeof renderPeriodeDropdown === 'function') {
        periodeList = Storage.getPeriodes();
        const sel = document.getElementById('periode-select');
        if (sel) {
            const currentSelected = activePeriodeId;
            sel.innerHTML = '';
            periodeList.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = p.nama_periode;
                if (p.is_active === 1) opt.selected = true;
                sel.appendChild(opt);
            });
            if (currentSelected && periodeList.some(p => p.id === currentSelected)) {
                activePeriodeId = currentSelected;
                sel.value = activePeriodeId;
            } else {
                const active = Storage.getActivePeriode();
                activePeriodeId = active ? active.id : (periodeList[0]?.id || null);
                if (activePeriodeId) sel.value = activePeriodeId;
            }
        }
    }

    updateBoyongCountBadge();

    // 3. Render ulang tab aktif jika ada perubahan dari cloud atau perangkat lain
    if (currentTab === 'dashboard') loadDashboard();
    else if (currentTab === 'matriks') loadMatriks();
    else if (currentTab === 'bukukas') loadBukuKas();
    else if (currentTab === 'pinjaman') loadPinjaman();
    else if (currentTab === 'tugas') loadTugas();
    if (typeof refreshTugasBadgesAndNotif === 'function') refreshTugasBadgesAndNotif(false);
});

// Alias method global
window.quickAddSantri = function(nama, kamar) {
    if (nama && typeof Storage !== 'undefined') {
        const res = Storage.addSantri({ nama_santri: nama, kamar_kelas: kamar || '' }, activePeriodeId);
        loadMatriks();
        loadDashboard();
        updateBoyongCountBadge();
        return res;
    }
    return tambahSantri();
};
window.submitPeriodeBaru = simpanPeriodeBaru;

// ============================================================
// INISIALISASI HALAMAN
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    // 0. Pengaman beforeunload & visibilitychange untuk flush perubahan tertunda ke Cloud
    window.addEventListener('beforeunload', () => {
        if (typeof flushPendingTarifSave === 'function') flushPendingTarifSave();
        if (typeof Storage !== 'undefined' && Storage.autoSaveSync) {
            Storage.autoSaveSync();
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (typeof flushPendingTarifSave === 'function') flushPendingTarifSave();
            if (typeof Storage !== 'undefined' && Storage.autoSaveSync) {
                Storage.autoSaveSync();
            }
        }
    });

    // 1. Inisialisasi CloudSync & IndexedDB
    if (typeof CloudSync !== 'undefined') {
        CloudSync.init();
        if (CloudSync.isConnected()) {
            try {
                const cloudData = await CloudSync.pullFromCloud();
                if (cloudData && typeof Storage !== 'undefined') {
                    // Data cloud sudah otomatis tersimpan ke lokal
                }
            } catch (e) {
                console.warn('[App] Bypass initial cloud sync:', e);
            }
            CloudSync.startAutoSync();
        }
    }

    // 2. Cek autentikasi sesi pengguna
    const user = Auth.checkAuth(true);
    if (!user) return;

    // 3. Terapkan kontrol hak akses UI
    Auth.applyUIPermissions();

    // 4. Muat periode aktif dan seluruh data tab
    loadPeriode();

    // 5. Perbarui badge jumlah santri boyong
    updateBoyongCountBadge();

    // 6. Pulihkan tab yang tersimpan dari sessionStorage jika ada
    renderCurrentTab();

    // 7. Perbarui status cloud badge
    if (typeof CloudSync !== 'undefined' && CloudSync.updateUIStatusBadge) {
        CloudSync.updateUIStatusBadge();
    }

    // 8. Hitung tugas otomatis/manual & tampilkan jendela notifikasi melayang bila ada hal penting
    if (typeof refreshTugasBadgesAndNotif === 'function') {
        refreshTugasBadgesAndNotif(true);
    }

    // 9. Sinkronkan ikon tema (Mode Malam / Terang)
    if (typeof applyTheme === 'function') {
        applyTheme(getCurrentTheme(), false);
    }

    // Inisialisasi ikon Lucide
    renderIcons();
});

// ============================================================
// MODE MALAM / MODE TERANG (DARK / LIGHT THEME)
// ============================================================
const THEME_STORAGE_KEY = 'ebendahara_theme';

function getCurrentTheme() {
    try {
        return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch (e) {
        return 'light';
    }
}

function applyTheme(theme, showFeedback = false) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark-mode', isDark);
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#0b1120' : '#ffffff');
    }
    try {
        localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch (e) {}

    const btn = document.getElementById('btn-toggle-theme');
    const icon = document.getElementById('theme-toggle-icon');
    const text = document.getElementById('theme-toggle-text');
    if (icon) {
        icon.outerHTML = `<i id="theme-toggle-icon" data-lucide="${isDark ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
    }
    if (text) {
        text.textContent = isDark ? 'Terang' : 'Malam';
    }
    if (btn) {
        btn.title = isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Malam';
    }
    renderIcons();
    if (showFeedback) {
        showToast(isDark ? 'Mode Malam diaktifkan' : 'Mode Terang diaktifkan', 'info');
    }
}

function toggleTheme() {
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next, true);
}

// Sinkronkan tema antar tab browser secara langsung
window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY) {
        applyTheme(getCurrentTheme(), false);
    }
});

// ============================================================
// TUGAS BENDAHARA (OTOMATIS & MANUAL) + NOTIFIKASI MELAYANG
// ============================================================
let _lastDaftarTunggakanText = '';

function parsePeriodeEndYear(namaPeriode) {
    const matches = String(namaPeriode || '').match(/20\d{2}/g);
    if (!matches || matches.length === 0) return null;
    return parseInt(matches[matches.length - 1], 10);
}

function getTugasOtomatisForPeriode(periodeId) {
    const pid = parseInt(periodeId || activePeriodeId);
    if (!pid) return [];

    const db = Storage.getData();
    const periode = (db.periode || []).find(p => p.id === pid) || { nama_periode: 'Periode Aktif', tipe_bulan: 'juli_juni', is_active: 1 };
    const now = new Date();
    const curMonth = now.getMonth() + 1;
    const curYear = now.getFullYear();

    // 1. Tugas Otomatis: Analisa Bulanan (bulan berjalan)
    const mk = Storage.getMatriksByPeriode(pid);
    const activeSantri = (mk.data || []).filter(s => s.is_active === 1);
    const totalAktif = activeSantri.length;
    let sudahBulanIni = 0;
    activeSantri.forEach(s => {
        if (s.status && s.status[curMonth] === 'sudah') sudahBulanIni++;
    });
    const sisaBelum = Math.max(0, totalAktif - sudahBulanIni);
    const tarifBulanIni = Storage.getTarifBulan(pid, curMonth);
    const kurangRp = sisaBelum * tarifBulanIni;

    const keyBulanan = `auto_bulanan_${pid}_${curYear}_${curMonth}`;
    const doneBulanan = Storage.getAutoTugasStatus(keyBulanan);

    const bk = Storage.getBukuKas(pid);
    const pj = Storage.getPinjaman(pid);
    const monthPrefix = `${curYear}-${String(curMonth).padStart(2, '0')}`;
    let bkBulanCount = 0;
    let bkBulanDebit = 0;
    let bkBulanKredit = 0;
    (bk.data || []).forEach(r => {
        if (r.tanggal && String(r.tanggal).startsWith(monthPrefix)) {
            bkBulanCount++;
            bkBulanDebit += (parseFloat(r.debit) || 0);
            bkBulanKredit += (parseFloat(r.kredit) || 0);
        }
    });

    const ketKasSantri = totalAktif === 0
        ? 'Kas Santri: Belum ada santri aktif.'
        : `Kas Santri: ${sudahBulanIni}/${totalAktif} lunas (${sisaBelum} belum • kurang ${formatRp(kurangRp)}).`;
    const ketBukuKas = `Buku Kas ${getBulanNama(curMonth)}: ${bkBulanCount} transaksi (Masuk ${formatRp(bkBulanDebit)} • Keluar ${formatRp(bkBulanKredit)} • Saldo saat ini ${formatRp(bk.saldo)}).`;

    const tugasBulanan = {
        key: keyBulanan,
        tipe: 'bulanan',
        judul: `Analisa Bulanan — ${getBulanNama(curMonth)} ${curYear}`,
        deskripsi: `${ketKasSantri} ${ketBukuKas}`,
        badge: sisaBelum > 0 ? 'Bulan Berjalan' : 'Kas Lunas 100%',
        isUrgent: !doneBulanan,
        isReady: true,
        done: doneBulanan,
        actions: [
            { label: 'Buka Kas Santri', fn: `bukaAnalisaBulanan(${curMonth})` },
            { label: 'Buka Buku Kas', fn: `switchTab('bukukas')` }
        ]
    };

    // 2. Tugas Otomatis: Rekapan & Pencatatan Buku Kas Tahunan (setiap akhir tahun ajaran)
    const tipeBulan = periode.tipe_bulan || 'juli_juni';
    const endMonth = tipeBulan === 'januari_desember' ? 12 : 6;
    const endMonthName = getBulanNama(endMonth);
    const endYear = parsePeriodeEndYear(periode.nama_periode);
    const isAkhirTahun = (periode.is_active === 0)
        || (endYear && (curYear > endYear || (curYear === endYear && curMonth >= endMonth)))
        || (!endYear && curMonth === endMonth);

    const keyTahunan = `auto_tahunan_${pid}`;
    const doneTahunan = Storage.getAutoTugasStatus(keyTahunan);

    const tugasTahunan = {
        key: keyTahunan,
        tipe: 'tahunan',
        judul: `Rekapan & Pencatatan Buku Kas Tahunan (${periode.nama_periode})`,
        deskripsi: `Debit ${formatRp(bk.total_debit)} • Kredit ${formatRp(bk.total_kredit)} • Saldo Akhir ${formatRp(bk.saldo)}${pj.total_belum_kembali > 0 ? ' • Pinjaman belum kembali ' + formatRp(pj.total_belum_kembali) : ''}. Catat rekap tahunan ke buku & cetak LPJ.`,
        badge: isAkhirTahun ? `Akhir Tahun (${endMonthName})` : `Terjadwal Akhir Tahun (${endMonthName}${endYear ? ' ' + endYear : ''})`,
        isUrgent: !doneTahunan && isAkhirTahun,
        isReady: isAkhirTahun,
        done: doneTahunan,
        actions: [
            { label: 'Cetak / Rekap LPJ', fn: 'openModalCetakLPJ()' },
            { label: 'Buka Buku Kas', fn: `switchTab('bukukas')` }
        ]
    };

    return [tugasBulanan, tugasTahunan];
}

function loadTugas() {
    if (!activePeriodeId) return;
    onTugasKategoriChange(false);
    updateTugasTunggakanPreview();
    renderTugasPage();
}

function onTugasKategoriChange(updateTitle = true) {
    const katEl = document.getElementById('tg-kategori');
    const minWrap = document.getElementById('tg-min-bulan-wrap');
    const judulEl = document.getElementById('tg-judul');
    if (!katEl) return;

    const isTunggakan = katEl.value === 'tunggakan_buku';
    if (minWrap) minWrap.style.display = isTunggakan ? '' : 'none';

    if (updateTitle && judulEl) {
        const minBln = Math.max(1, parseInt(document.getElementById('tg-min-bulan')?.value, 10) || 2);
        if (isTunggakan && (!judulEl.value.trim() || judulEl.value.startsWith('Catat tunggakan kas'))) {
            judulEl.value = `Catat tunggakan kas ≥ ${minBln} bulan di buku`;
        } else if (!isTunggakan && judulEl.value.startsWith('Catat tunggakan kas')) {
            judulEl.value = '';
        }
    }
    updateTugasTunggakanPreview();
}

function updateTugasTunggakanPreview() {
    const previewEl = document.getElementById('tg-tunggakan-preview');
    const minEl = document.getElementById('tg-min-bulan');
    const judulEl = document.getElementById('tg-judul');
    const katEl = document.getElementById('tg-kategori');
    if (!previewEl || !minEl || !activePeriodeId) return;

    const minBln = Math.max(1, Math.min(12, parseInt(minEl.value, 10) || 1));
    const list = Storage.getSantriTunggakanByMinBulan(activePeriodeId, minBln);
    previewEl.textContent = `${list.length} santri`;

    if (katEl && katEl.value === 'tunggakan_buku' && judulEl && (!judulEl.value.trim() || /^Catat tunggakan kas/.test(judulEl.value))) {
        judulEl.value = `Catat tunggakan kas ≥ ${minBln} bulan di buku`;
    }
}

function tambahTugasManual() {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit dengan PIN untuk menambah tugas.', 'warning');
        return;
    }
    const kat = document.getElementById('tg-kategori')?.value || 'tunggakan_buku';
    const minBln = parseInt(document.getElementById('tg-min-bulan')?.value, 10) || 2;
    let judul = (document.getElementById('tg-judul')?.value || '').trim();
    const prioritas = document.getElementById('tg-prioritas')?.value || 'penting';
    const tenggat = document.getElementById('tg-tenggat')?.value || '';
    const catatan = (document.getElementById('tg-catatan')?.value || '').trim();

    if (!judul) {
        if (kat === 'tunggakan_buku') {
            judul = `Catat tunggakan kas ≥ ${minBln} bulan di buku`;
        } else {
            showToast('Judul tugas wajib diisi!', 'warning');
            return;
        }
    }

    Storage.addTugasManual({
        periode_id: activePeriodeId,
        judul,
        kategori: kat,
        min_bulan_tunggakan: minBln,
        catatan,
        prioritas,
        tenggat
    });

    if (document.getElementById('tg-judul')) document.getElementById('tg-judul').value = '';
    if (document.getElementById('tg-catatan')) document.getElementById('tg-catatan').value = '';
    if (document.getElementById('tg-tenggat')) document.getElementById('tg-tenggat').value = '';

    showToast('Tugas baru berhasil ditambahkan!', 'success');
    renderTugasPage();
    refreshTugasBadgesAndNotif(false);
}

function toggleTugasManualUI(id) {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit untuk mengubah status tugas.', 'warning');
        return;
    }
    const updated = Storage.toggleTugasManual(id);
    showToast(updated.is_done ? 'Tugas ditandai selesai!' : 'Tugas dibuka kembali.', updated.is_done ? 'success' : 'info');
    renderTugasPage();
    refreshTugasBadgesAndNotif(false);
}

function hapusTugasManualUI(id) {
    if (Auth.isReadOnly()) {
        showToast('Akses ditolak!', 'warning');
        return;
    }
    Storage.deleteTugasManual(id);
    showToast('Tugas berhasil dihapus.', 'success');
    renderTugasPage();
    refreshTugasBadgesAndNotif(false);
}

function toggleAutoTugasUI(key) {
    if (Auth.isReadOnly()) {
        showToast('Kunci Tampilan aktif! Buka Mode Edit untuk menandai tugas selesai.', 'warning');
        return;
    }
    const isNowDone = Storage.toggleAutoTugas(key);
    showToast(isNowDone ? 'Tugas otomatis ditandai selesai!' : 'Tugas otomatis diaktifkan kembali.', isNowDone ? 'success' : 'info');
    renderTugasPage();
    refreshTugasBadgesAndNotif(false);
}

function bukaAnalisaBulanan(bulan) {
    switchTab('matriks');
    const sel = document.getElementById('calc-bulan');
    if (sel) {
        sel.value = bulan;
        onCalcBulanChange();
    }
}

function renderTugasPage() {
    const autoContainer = document.getElementById('tugas-otomatis-list');
    const manualContainer = document.getElementById('tugas-manual-list');
    const manualCountEl = document.getElementById('tugas-manual-count');
    if (!autoContainer || !manualContainer || !activePeriodeId) return;

    const isReadOnly = Auth.isReadOnly();
    const autoList = getTugasOtomatisForPeriode(activePeriodeId);
    const manualList = Storage.getTugasList(activePeriodeId);

    // 1. Render Tugas Otomatis
    autoContainer.innerHTML = autoList.map(item => {
        const cardBorder = item.done
            ? 'border-emerald-200 bg-emerald-50/40'
            : (item.isUrgent ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-slate-50/60');
        const badgeCls = item.done
            ? 'bg-emerald-100 text-emerald-700'
            : (item.isUrgent ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-700');

        return `<div class="rounded-xl p-3 border ${cardBorder} transition">
            <div class="flex items-start justify-between gap-2 mb-1.5">
                <div class="min-w-0">
                    <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeCls} mb-1">
                        ${item.done ? '✓ Selesai' : escHtml(item.badge)}
                    </span>
                    <p class="text-xs sm:text-sm font-bold ${item.done ? 'line-through text-slate-400' : 'text-slate-800'}">${escHtml(item.judul)}</p>
                </div>
                ${!isReadOnly ? `
                <button type="button" onclick="toggleAutoTugasUI('${escHtml(item.key)}')"
                    class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${item.done
                        ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'}">
                    ${item.done ? 'Buka Lagi' : '✓ Tandai Selesai'}
                </button>` : ''}
            </div>
            <p class="text-[11px] text-slate-600 leading-relaxed mb-2">${escHtml(item.deskripsi)}</p>
            <div class="flex items-center gap-2 flex-wrap">
                ${(item.actions || []).map(act => `
                <button type="button" onclick="${act.fn}"
                    class="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition">
                    ${escHtml(act.label)} →
                </button>`).join('')}
            </div>
        </div>`;
    }).join('');

    // 2. Render Tugas Manual
    const pendingManual = manualList.filter(t => !t.is_done).length;
    if (manualCountEl) manualCountEl.textContent = `${pendingManual} aktif / ${manualList.length} total`;

    if (manualList.length === 0) {
        manualContainer.innerHTML = `<div class="text-center py-6 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
            Belum ada tugas manual. Gunakan form di atas untuk membuat tugas pencatatan tunggakan di buku atau pengingat lainnya.
        </div>`;
    } else {
        manualContainer.innerHTML = manualList.map(t => {
            const isTunggakan = t.kategori === 'tunggakan_buku';
            const tunggakanSantri = isTunggakan
                ? Storage.getSantriTunggakanByMinBulan(activePeriodeId, t.min_bulan_tunggakan || 1)
                : [];
            const totalRpTunggakan = tunggakanSantri.reduce((sum, x) => sum + x.total_tunggakan, 0);

            const borderCls = t.is_done
                ? 'border-emerald-200 bg-emerald-50/30 opacity-80'
                : (t.prioritas === 'penting' ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 bg-white');

            return `<div class="rounded-xl p-3 border ${borderCls}">
                <div class="flex items-start justify-between gap-2 mb-1">
                    <div class="flex items-start gap-2 min-w-0">
                        ${!isReadOnly ? `
                        <input type="checkbox" ${t.is_done ? 'checked' : ''} onchange="toggleTugasManualUI(${t.id})"
                            class="mt-0.5 w-4 h-4 rounded text-emerald-600 cursor-pointer shrink-0">` : ''}
                        <div class="min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap mb-0.5">
                                ${t.prioritas === 'penting' && !t.is_done ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Penting</span>` : ''}
                                ${isTunggakan ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">Min. ${t.min_bulan_tunggakan || 1} Bln</span>` : ''}
                                ${t.tenggat ? `<span class="text-[10px] text-slate-500">Tenggat: ${formatTanggalShort(t.tenggat)}</span>` : ''}
                            </div>
                            <p class="text-xs sm:text-sm font-bold ${t.is_done ? 'line-through text-slate-400' : 'text-slate-800'}">${escHtml(t.judul)}</p>
                            ${t.catatan ? `<p class="text-[11px] text-slate-500 mt-0.5">${escHtml(t.catatan)}</p>` : ''}
                        </div>
                    </div>
                    ${!isReadOnly ? `
                    <button type="button" onclick="hapusTugasManualUI(${t.id})" class="btn-danger p-1 shrink-0" title="Hapus Tugas">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>` : ''}
                </div>
                ${isTunggakan ? `
                <div class="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[11px] font-semibold text-rose-600">
                        ${tunggakanSantri.length} santri menunggak ≥ ${t.min_bulan_tunggakan || 1} bln (${formatRp(totalRpTunggakan)})
                    </span>
                    <button type="button" onclick="openModalDaftarTunggakan(${t.min_bulan_tunggakan || 1}, '${escHtml(t.judul)}')"
                        class="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition">
                        Lihat Daftar Santri →
                    </button>
                </div>` : ''}
            </div>`;
        }).join('');
    }
    renderIcons();
}

function openModalDaftarTunggakan(minBulan, judul) {
    const list = Storage.getSantriTunggakanByMinBulan(activePeriodeId, minBulan);
    const totalRp = list.reduce((s, x) => s + x.total_tunggakan, 0);

    document.getElementById('mdt-title').textContent = `Daftar Tunggakan ≥ ${minBulan} Bulan`;
    document.getElementById('mdt-subtitle').textContent = `${judul || 'Pencatatan Tunggakan'} — Ditemukan ${list.length} santri aktif dengan total tunggakan ${formatRp(totalRp)}.`;

    const tbody = document.getElementById('mdt-tbody');
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-emerald-600 font-semibold">Alhamdulillah, tidak ada santri yang menunggak ≥ ${minBulan} bulan.</td></tr>`;
        _lastDaftarTunggakanText = '';
    } else {
        tbody.innerHTML = list.map((s, idx) => `
            <tr class="hover:bg-slate-50">
                <td class="p-2 text-center text-slate-400">${idx + 1}</td>
                <td class="p-2 font-semibold text-slate-800">${escHtml(s.nama_santri)}</td>
                <td class="p-2 text-slate-500">${escHtml(s.kamar_kelas)}</td>
                <td class="p-2 text-center font-bold text-rose-600">${s.bulan_belum} bln</td>
                <td class="p-2 text-right font-bold text-slate-800">${formatRp(s.total_tunggakan)}</td>
            </tr>
        `).join('');

        _lastDaftarTunggakanText = `DAFTAR TUNGGAKAN KAS >= ${minBulan} BULAN (${list.length} Santri | Total ${formatRp(totalRp)})\n`
            + list.map((s, i) => `${i + 1}. ${s.nama_santri} (${s.kamar_kelas}) - ${s.bulan_belum} bln - ${formatRp(s.total_tunggakan)}`).join('\n');
    }

    openModal('modal-daftar-tunggakan');
    renderIcons();
}

async function salinDaftarTunggakan() {
    if (!_lastDaftarTunggakanText) {
        showToast('Tidak ada daftar tunggakan untuk disalin.', 'info');
        return;
    }
    try {
        await navigator.clipboard.writeText(_lastDaftarTunggakanText);
        showToast('Daftar tunggakan disalin! Siap ditempel atau dicatat ke buku.', 'success');
    } catch (e) {
        showToast('Gagal menyalin otomatis. Silakan catat langsung dari tabel.', 'warning');
    }
}

function refreshTugasBadgesAndNotif(autoOpenIfImportant = false) {
    if (!activePeriodeId) return;

    const autoList = getTugasOtomatisForPeriode(activePeriodeId);
    const manualList = Storage.getTugasList(activePeriodeId);
    const pj = Storage.getPinjaman(activePeriodeId);

    const autoUrgent = autoList.filter(a => a.isUrgent && !a.done);
    const manualPending = manualList.filter(t => !t.is_done);
    const totalPendingTasks = autoUrgent.length + manualPending.length;

    // Update badge di tab Desktop & Mobile (Tugas + Pinjaman Belum Lunas)
    const navBadge = document.getElementById('nav-tugas-badge');
    const mobBadge = document.getElementById('mobile-tugas-badge');
    [navBadge, mobBadge].forEach(el => {
        if (!el) return;
        if (totalPendingTasks > 0) {
            el.textContent = totalPendingTasks;
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    });

    const jmlPinjamBelumLunas = (pj.data || []).filter(p => (parseFloat(p.total_kembali) || 0) < (parseFloat(p.total_ambil) || 0)).length;
    const navPinjBadge = document.getElementById('nav-pinjaman-badge');
    const mobPinjBadge = document.getElementById('mobile-pinjaman-badge');
    [navPinjBadge, mobPinjBadge].forEach(el => {
        if (!el) return;
        if (jmlPinjamBelumLunas > 0) {
            el.textContent = jmlPinjamBelumLunas;
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    });

    // Kumpulkan item penting untuk Jendela Notifikasi Melayang
    const notifItems = [];
    manualPending.filter(t => t.prioritas === 'penting').forEach(t => {
        const extra = t.kategori === 'tunggakan_buku'
            ? ` (${Storage.getSantriTunggakanByMinBulan(activePeriodeId, t.min_bulan_tunggakan || 1).length} santri)`
            : '';
        notifItems.push({
            tag: 'Tugas Penting',
            tagCls: 'bg-rose-100 text-rose-700',
            title: t.judul + extra,
            desc: t.catatan || 'Segera selesaikan / catat di buku kas.',
            onClick: 'openTugasFromNotif()'
        });
    });

    autoUrgent.forEach(a => {
        notifItems.push({
            tag: a.tipe === 'tahunan' ? 'Akhir Tahun Ajaran' : 'Analisa Bulanan',
            tagCls: a.tipe === 'tahunan' ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-800',
            title: a.judul,
            desc: a.deskripsi,
            onClick: 'openTugasFromNotif()'
        });
    });

    if (pj.total_belum_kembali > 0) {
        const jmlPinjam = (pj.data || []).filter(p => p.total_kembali < p.total_ambil).length;
        notifItems.push({
            tag: 'Info Pinjaman',
            tagCls: 'bg-blue-100 text-blue-700',
            title: `${jmlPinjam} pinjaman belum lunas (${formatRp(pj.total_belum_kembali)})`,
            desc: 'Pantau pengembalian di tab Pinjaman.',
            onClick: "minimizeFloatingNotif(); switchTab('pinjaman')"
        });
    }

    const fabBadge = document.getElementById('floating-notif-badge');
    const subEl = document.getElementById('floating-notif-sub');
    const bodyEl = document.getElementById('floating-notif-body');
    const panelEl = document.getElementById('floating-notif-panel');

    if (fabBadge) {
        if (notifItems.length > 0) {
            fabBadge.textContent = notifItems.length;
            fabBadge.classList.remove('hidden');
        } else {
            fabBadge.classList.add('hidden');
        }
    }
    if (subEl) {
        subEl.textContent = notifItems.length > 0
            ? `${notifItems.length} pengingat penting aktif`
            : 'Semua beres, tidak ada pengingat mendesak';
    }
    if (bodyEl) {
        if (notifItems.length === 0) {
            bodyEl.innerHTML = `<div class="text-center py-4 text-xs text-slate-400">Semua tugas penting &amp; analisa sudah beres 🎉</div>`;
        } else {
            bodyEl.innerHTML = notifItems.slice(0, 5).map(n => `
                <button type="button" onclick="${n.onClick}"
                    class="w-full text-left bg-white hover:bg-blue-50/70 border border-slate-200 rounded-lg p-2.5 transition block shadow-sm">
                    <span class="inline-block text-[9px] font-bold px-1.5 py-0.5 rounded ${n.tagCls} mb-1">${escHtml(n.tag)}</span>
                    <p class="text-xs font-bold text-slate-800 leading-snug">${escHtml(n.title)}</p>
                    <p class="text-[10px] text-slate-500 mt-0.5 line-clamp-2">${escHtml(n.desc)}</p>
                </button>
            `).join('');
        }
    }

    if (autoOpenIfImportant && panelEl && notifItems.length > 0) {
        const isMinimized = sessionStorage.getItem('ebendahara_notif_minimized') === '1';
        if (!isMinimized) {
            panelEl.classList.remove('hidden');
        }
    }
    renderIcons();
}

function toggleFloatingNotif() {
    const panel = document.getElementById('floating-notif-panel');
    if (!panel) return;
    const willOpen = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !willOpen);
    try {
        sessionStorage.setItem('ebendahara_notif_minimized', willOpen ? '0' : '1');
    } catch (e) {}
    if (willOpen) renderIcons();
}

function minimizeFloatingNotif() {
    const panel = document.getElementById('floating-notif-panel');
    if (panel) panel.classList.add('hidden');
    try { sessionStorage.setItem('ebendahara_notif_minimized', '1'); } catch (e) {}
}

function openTugasFromNotif() {
    minimizeFloatingNotif();
    switchTab('tugas');
}
