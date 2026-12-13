/* MedPass BCMA Frontend Application */

(function () {
  const DEVICE_ID = `Unit-2N iPad #${Math.floor(1 + Math.random() * 4)}`;
  const NURSE_NAME = 'A. Rivera, RN';

  const ui = {
    state: null,
    selectedResidentId: null,
    verifiedResidentId: null, // Must match selectedResidentId after wristband QR scan
    activeTab: 'scheduled', // 'scheduled' | 'prn' | 'history'
    activeScan: null, // { resident, order, evaluation, qrPayload }
    verifyForm: {
      reason: '',
      customReason: '',
      prescriberOverrideConfirmed: false,
      highAlertConfirmed: false,
      prnReason: '',
      prnPreScore: null,
      holdMode: false,
    },
    epicConfig: null,
    epicTab: 'connect', // 'connect' | 'hl7' | 'audit'
    sseConnected: false,
    cameraStream: null,
    cameraTimer: null,
  };

  // ==================== HELPERS ====================
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function fmtMinHuman(mins) {
    const abs = Math.max(0, Math.round(Math.abs(mins)));
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function cIcon(name, size = 15, extraClass = 'mr-1') {
    if (typeof window.calmaIcon === 'function') {
      return window.calmaIcon(name, size, extraClass);
    }
    return '';
  }

  function toast(message, variant = 'default') {
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = `toast ${variant}`;
    const iconName =
      variant === 'safe' ? 'check' : variant === 'warn' ? 'alert' : variant === 'stop' ? 'stop' : 'bell';
    el.innerHTML = `${cIcon(iconName, 17, '')}<span>${esc(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 4200);
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  // ==================== STATE & SSE SYNC ====================
  async function loadState() {
    try {
      const { ok, data } = await apiFetch('./api/state');
      if (!ok || !data || !Array.isArray(data.residents)) {
        const appView = document.getElementById('view-app');
        if (appView && !appView.classList.contains('hidden')) {
          toast('Unable to reach central MAR server.', 'stop');
        }
        return false;
      }
      ui.state = data;
    } catch {
      return false;
    }

    // Keep active Step-3 scan evaluation fresh if a vital or another iPad changed state
    if (ui.activeScan) {
      const updatedOrder = ui.state.orders.find((o) => o.id === ui.activeScan.order.id);
      const updatedResident = ui.state.residents.find((r) => r.id === ui.activeScan.resident.id);
      if (updatedOrder && updatedResident) {
        const evalRes = await apiFetch('/api/evaluate', {
          method: 'POST',
          body: JSON.stringify({ residentId: updatedResident.id, orderId: updatedOrder.id }),
        });
        if (evalRes.ok) {
          ui.activeScan.order = updatedOrder;
          ui.activeScan.resident = updatedResident;
          ui.activeScan.evaluation = evalRes.data.evaluation;
          if (ui.activeScan.evaluation.decision === 'HARD_STOP') {
            showHardStopFromEvaluation(ui.activeScan.evaluation, updatedOrder, updatedResident);
            ui.activeScan = null;
          }
        }
      }
    }

    renderAll();
    return true;
  }

  function connectSse() {
    const es = new EventSource('./api/events');
    es.onopen = () => {
      ui.sseConnected = true;
      updateSyncPill();
    };
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (ui.state && typeof msg.connectedDevices === 'number') {
          ui.state.connectedDevices = msg.connectedDevices;
          updateSyncPill();
        }
        if (msg.eventType === 'ADMINISTRATION_RECORDED') {
          const rec = msg.record;
          if (rec && rec.deviceName !== DEVICE_ID) {
            toast(
              `Synced from ${rec.deviceName}: ${rec.drugName} ${rec.status === 'completed' ? 'GIVEN' : 'HELD'} for ${msg.residentName} by ${rec.nurseName}`,
              'warn'
            );
          }
          loadState();
        } else if (
          msg.eventType === 'VITAL_RECORDED' ||
          msg.eventType === 'PRN_FOLLOWUP_RECORDED' ||
          msg.eventType === 'EPIC_SYNCED' ||
          msg.eventType === 'STATE_RESET'
        ) {
          loadState();
        }
      } catch {
        // Ignore non-JSON heartbeat
      }
    };
    es.onerror = () => {
      ui.sseConnected = false;
      updateSyncPill();
    };
  }

  function updateSyncPill() {
    const pill = document.getElementById('sync-status-pill');
    const text = document.getElementById('sync-status-text');
    const count = ui.state?.connectedDevices || 1;
    if (ui.sseConnected) {
      pill.classList.remove('offline');
      const modeTag = ui.state?.mode === 'epic-sandbox' ? 'Epic R4 · ' : '';
      text.textContent = `${modeTag}Live Sync · ${count} ${count === 1 ? 'iPad' : 'iPads'}`;
    } else {
      pill.classList.add('offline');
      text.textContent = 'Sync Reconnecting...';
    }
  }

  // ==================== HARD STOP MODAL ====================
  function showHardStop({ title, reasonTitle, reasonDetail, meta }) {
    document.getElementById('hardstop-title').textContent = title || 'Administration Blocked';
    document.getElementById('hardstop-reason-title').textContent = reasonTitle;
    document.getElementById('hardstop-reason-detail').textContent = reasonDetail;
    document.getElementById('hardstop-meta').textContent = meta || '';
    document.getElementById('hardstop-modal').classList.remove('hidden');
  }

  function showHardStopFromEvaluation(evaluation, order, resident) {
    const primary = evaluation.blocks[0] || {
      code: 'HARD_STOP',
      title: 'Safety Rule Violation',
      detail: 'This administration cannot proceed.',
    };
    showHardStop({
      title: primary.right ? `HARD STOP · ${primary.right}` : 'HARD STOP · Do Not Administer',
      reasonTitle: primary.title,
      reasonDetail: primary.detail,
      meta: `Code: ${primary.code} | Resident: ${resident?.name || 'None'} (${resident?.opaqueId || '—'}) | Order: ${order?.opaqueId || '—'} (${order?.drugName || 'Unknown'})`,
    });
  }

  function closeHardStop() {
    document.getElementById('hardstop-modal').classList.add('hidden');
  }

  // ==================== GENERIC MODAL & CAMERA ====================
  function openModal(title, bodyHtml, { wide = false } = {}) {
    stopCamera();
    document.getElementById('generic-modal-title').textContent = title;
    const panel = document.getElementById('generic-modal-panel');
    panel.classList.toggle('wide', Boolean(wide));
    document.getElementById('generic-modal-body').innerHTML = bodyHtml;
    document.getElementById('generic-modal').classList.remove('hidden');
  }

  function closeModal() {
    stopCamera();
    document.getElementById('generic-modal').classList.add('hidden');
  }

  function stopCamera() {
    if (ui.cameraTimer) {
      clearInterval(ui.cameraTimer);
      ui.cameraTimer = null;
    }
    if (ui.cameraStream) {
      ui.cameraStream.getTracks().forEach((t) => t.stop());
      ui.cameraStream = null;
    }
  }

  // ==================== QR SCAN PIPELINE ====================
  async function handleResidentQrScan(rawPayload) {
    const { ok, data } = await apiFetch('/api/scan/resident', {
      method: 'POST',
      body: JSON.stringify({ payload: rawPayload }),
    });
    if (!ok) {
      showHardStop({
        title: 'HARD STOP · Wristband Verification Failed',
        reasonTitle: data.errorCode || 'Invalid Wristband QR',
        reasonDetail: data.message || 'Could not verify resident wristband.',
        meta: `Scanned Payload: ${rawPayload}`,
      });
      return;
    }
    closeModal();
    ui.selectedResidentId = data.resident.id;
    ui.verifiedResidentId = data.resident.id;
    ui.activeScan = null;
    ui.activeTab = 'scheduled';
    toast(`Wristband verified: ${data.resident.name} (Room ${data.resident.room})`, 'safe');
    await loadState();
  }

  async function handleMedicationQrScan(rawPayload) {
    if (!ui.verifiedResidentId) {
      toast('Scan the resident wristband first.', 'warn');
      return;
    }
    const { ok, data } = await apiFetch('/api/scan/medication', {
      method: 'POST',
      body: JSON.stringify({ payload: rawPayload, residentId: ui.verifiedResidentId }),
    });

    closeModal();

    if (!ok) {
      showHardStop({
        title: 'HARD STOP · Label Verification Failed',
        reasonTitle: data.title || data.errorCode || 'Invalid Medication Label',
        reasonDetail: data.message || 'Unverified or tampered medication QR label.',
        meta: `Error: ${data.errorCode || 'INVALID_QR'} | Raw Payload: ${rawPayload}`,
      });
      return;
    }

    if (data.evaluation.decision === 'HARD_STOP') {
      showHardStopFromEvaluation(data.evaluation, data.order, data.resident);
      await loadState();
      return;
    }

    // Valid scan -> Enter Step 3 Verify & Record
    ui.activeScan = {
      resident: data.resident,
      order: data.order,
      evaluation: data.evaluation,
      qrPayload: rawPayload,
    };
    ui.verifyForm = {
      reason: '',
      customReason: '',
      prescriberOverrideConfirmed: false,
      highAlertConfirmed: false,
      prnReason: data.order.prn?.reasonOptions?.[0] || '',
      prnPreScore: null,
      holdMode: false,
    };
    renderAll();
  }

  // ==================== SCANNER MODAL ====================
  function openScannerModal(mode) {
    // mode: 'resident' | 'medication'
    const isRes = mode === 'resident';
    const resident = ui.state.residents.find((r) => r.id === ui.verifiedResidentId);
    const otherResident = ui.state.residents.find((r) => r.id !== ui.verifiedResidentId);
    const otherOrder = otherResident && ui.state.orders.find((o) => o.patientId === otherResident.id && o.status === 'active');

    let quickButtonsHtml = '';
    if (isRes) {
      quickButtonsHtml = ui.state.residents
        .map(
          (r) => `
          <button type="button" class="sim-scan-btn" data-sim-qr="${esc(r.qrPayload)}" data-scan-kind="resident">
            <strong>${esc(r.name)} · Room ${esc(r.room)}</strong>
            <span class="mono" style="font-size:11px;color:var(--ink-muted)">${esc(r.qrPayload)}</span>
          </button>`
        )
        .join('');
      quickButtonsHtml += `
        <button type="button" class="sim-scan-btn danger-test" data-sim-qr="MP1:RES:RES7K9P2:DEADBEEF" data-scan-kind="resident">
          <strong style="color:var(--stop-ink)">Test Tampered Wristband QR</strong>
          <span style="font-size:11.5px;color:var(--ink-secondary)">Invalid HMAC signature -> HARD STOP</span>
        </button>`;
    } else {
      const residentOrders = ui.state.orders.filter((o) => o.patientId === ui.verifiedResidentId);
      quickButtonsHtml = residentOrders
        .map(
          (o) => `
          <button type="button" class="sim-scan-btn ${o.status !== 'active' ? 'danger-test' : ''}" data-sim-qr="${esc(o.qrPayload)}" data-scan-kind="medication">
            <strong>${esc(o.drugName)} ${esc(o.doseDisplay)}</strong>
            <span style="font-size:11.5px;color:var(--ink-secondary)">${o.isPrn ? 'PRN' : 'Scheduled'}${o.status !== 'active' ? ' · DISCONTINUED' : ''}</span>
            <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">${esc(o.qrPayload)}</span>
          </button>`
        )
        .join('');

      // Add explicit Safety Error Test Scans!
      if (otherOrder) {
        quickButtonsHtml += `
          <button type="button" class="sim-scan-btn danger-test" data-sim-qr="${esc(otherOrder.qrPayload)}" data-scan-kind="medication">
            <strong style="color:var(--stop-ink)">Test Wrong Resident Med</strong>
            <span style="font-size:11.5px;color:var(--ink-secondary)">${esc(otherOrder.drugName)} (belongs to ${esc(otherResident.name)})</span>
            <span class="mono" style="font-size:10.5px;color:var(--ink-muted)">${esc(otherOrder.qrPayload)}</span>
          </button>`;
      }
      quickButtonsHtml += `
        <button type="button" class="sim-scan-btn danger-test" data-sim-qr="MP1:ORD:ORD841A2:0000BAD0" data-scan-kind="medication">
          <strong style="color:var(--stop-ink)">Test Tampered Med Label</strong>
          <span style="font-size:11.5px;color:var(--ink-secondary)">Forged HMAC signature -> HARD STOP</span>
        </button>`;
    }

    const html = `
      <div class="scanner-video-wrap" id="scanner-video-wrap">
        <video id="scanner-video" playsinline muted class="hidden"></video>
        <div class="scanner-reticle hidden" id="scanner-reticle"></div>
        <div id="scanner-camera-placeholder" style="text-align:center;padding:24px;">
          <p style="margin:0 0 12px;font-weight:600;color:#fff;">
            ${isRes ? 'Point iPad camera at Resident Wristband QR' : `Scanning Medication for ${esc(resident?.name || 'Resident')}`}
          </p>
          <button type="button" class="btn btn-primary" id="btn-start-camera">Enable Camera Scanner</button>
          <p style="margin:10px 0 0;font-size:12px;color:#94a3b8;">
            Supports native camera QR detection, Bluetooth barcode sleds, or instant simulated scans below.
          </p>
        </div>
      </div>

      <form id="manual-wedge-form" style="display:flex;gap:8px;">
        <input
          type="text"
          id="wedge-qr-input"
          class="input mono"
          style="flex:1;"
          placeholder="${isRes ? 'MP1:RES:RES7K9P2:...' : 'MP1:ORD:ORD841A2:...'}"
          autocomplete="off"
        />
        <button type="submit" class="btn btn-primary">Verify QR</button>
      </form>

      <div>
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);margin-bottom:8px;">
          Quick-Scan Simulator (Uses Real HMAC Verification)
        </div>
        <div class="sim-scan-grid">${quickButtonsHtml}</div>
      </div>
    `;

    openModal(isRes ? 'Step 1 · Scan Resident Wristband' : 'Step 2 · Scan Medication Label', html);

    document.getElementById('manual-wedge-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('wedge-qr-input').value.trim();
      if (!val) return;
      if (isRes) handleResidentQrScan(val);
      else handleMedicationQrScan(val);
    });

    document.querySelectorAll('[data-sim-qr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const payload = btn.getAttribute('data-sim-qr');
        if (isRes) handleResidentQrScan(payload);
        else handleMedicationQrScan(payload);
      });
    });

    document.getElementById('btn-start-camera').addEventListener('click', () => startCameraScanner(mode));
  }

  async function startCameraScanner(mode) {
    const video = document.getElementById('scanner-video');
    const reticle = document.getElementById('scanner-reticle');
    const placeholder = document.getElementById('scanner-camera-placeholder');

    if (!navigator.mediaDevices?.getUserMedia) {
      toast('Camera API unavailable in this browser context. Use the simulator or barcode input.', 'warn');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      ui.cameraStream = stream;
      video.srcObject = stream;
      await video.play();
      placeholder.classList.add('hidden');
      video.classList.remove('hidden');
      reticle.classList.remove('hidden');

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        ui.cameraTimer = setInterval(async () => {
          try {
            const codes = await detector.detect(video);
            if (codes.length > 0 && codes[0].rawValue) {
              const raw = codes[0].rawValue;
              stopCamera();
              if (mode === 'resident') handleResidentQrScan(raw);
              else handleMedicationQrScan(raw);
            }
          } catch {
            // Frame not ready yet
          }
        }, 350);
      } else {
        toast('Camera live — use a Chromium/Safari BarcodeDetector device or tap a simulated QR below.', 'warn');
      }
    } catch {
      toast('Camera permission unavailable. Use the Quick-Scan Simulator or manual barcode input.', 'warn');
    }
  }

  // ==================== SUBMIT ADMINISTRATION / HOLD ====================
  async function submitPassAction(action) {
    if (!ui.activeScan) return;
    const { resident, order, evaluation } = ui.activeScan;
    const finalReason = ui.verifyForm.customReason.trim() || ui.verifyForm.reason;

    const payload = {
      clientRequestId: `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      residentId: resident.id,
      orderId: order.id,
      action,
      nurseName: NURSE_NAME,
      deviceName: DEVICE_ID,
      qrVerified: true,
      reason: finalReason,
      prescriberOverrideConfirmed: ui.verifyForm.prescriberOverrideConfirmed,
      highAlertConfirmed: ui.verifyForm.highAlertConfirmed,
      prnReason: ui.verifyForm.prnReason,
      prnPreScore: ui.verifyForm.prnPreScore,
    };

    const { ok, status, data } = await apiFetch('/api/administrations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!ok) {
      if (status === 409 || data.code === 'DOUBLE_DOSE' || data.evaluation?.decision === 'HARD_STOP') {
        showHardStop({
          title: status === 409 ? 'HARD STOP · Multi-iPad Double Dose Blocked' : 'HARD STOP · Administration Blocked',
          reasonTitle: data.code || 'Safety Block',
          reasonDetail: data.message,
          meta: `Authoritative Server Rejection (HTTP ${status}) | Device: ${DEVICE_ID}`,
        });
        ui.activeScan = null;
        await loadState();
        return;
      }
      toast(data.message || 'Please complete required documentation.', 'warn');
      return;
    }

    toast(
      action === 'given'
        ? `Recorded GIVEN: ${order.drugName} ${order.doseDisplay} for ${resident.name} (HL7v2 RAS^O17 queued)`
        : `Recorded HELD: ${order.drugName} for ${resident.name}`,
      action === 'given' ? 'safe' : 'warn'
    );
    ui.activeScan = null;
    await loadState();
  }

  // ==================== BEDSIDE VITAL LOGGING ====================
  async function submitVitalInline(residentId, loinc, label, shortLabel, unit, value) {
    if (value === '' || isNaN(Number(value))) {
      toast(`Enter a valid numeric ${label}.`, 'warn');
      return;
    }
    const { ok, data } = await apiFetch('/api/vitals', {
      method: 'POST',
      body: JSON.stringify({
        residentId,
        loinc,
        label,
        shortLabel,
        unit,
        value: Number(value),
        nurseName: NURSE_NAME,
        deviceName: DEVICE_ID,
      }),
    });
    if (!ok) {
      toast(data.message || 'Failed to record vital.', 'stop');
      return;
    }
    toast(`Recorded bedside ${label}: ${value} ${unit} — safety checks re-evaluated.`, 'safe');
    await loadState();
  }

  function openAddVitalModal(resident) {
    const html = `
      <form id="add-vital-form" style="display:flex;flex-direction:column;gap:14px;">
        <div class="form-grid">
          <div class="field">
            <label for="vital-type-select">Vital / Point-of-Care Parameter</label>
            <select id="vital-type-select" class="input">
              <option value="8867-4|Heart Rate|HR|bpm">Heart Rate (bpm)</option>
              <option value="8480-6|Systolic BP|SBP|mmHg">Systolic BP (mmHg)</option>
              <option value="8462-4|Diastolic BP|DBP|mmHg">Diastolic BP (mmHg)</option>
              <option value="2339-0|Blood Glucose|BG|mg/dL">Blood Glucose (mg/dL)</option>
            </select>
          </div>
          <div class="field">
            <label for="vital-value-input">Measured Value</label>
            <input type="number" step="0.1" id="vital-value-input" class="input mono" placeholder="e.g. 68" required />
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn" id="btn-cancel-vital">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Bedside Vital</button>
        </div>
      </form>
    `;
    openModal(`Log Bedside Vital · ${resident.name}`, html);
    document.getElementById('btn-cancel-vital').addEventListener('click', closeModal);
    document.getElementById('add-vital-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const [loinc, label, shortLabel, unit] = document.getElementById('vital-type-select').value.split('|');
      const val = document.getElementById('vital-value-input').value;
      closeModal();
      await submitVitalInline(resident.id, loinc, label, shortLabel, unit, val);
    });
  }

  // ==================== PRN FOLLOW-UP MODAL ====================
  function openPrnFollowUpModal(followUp) {
    let selectedPost = null;
    const html = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="background:var(--bg-canvas);padding:12px 14px;border-radius:10px;">
          <strong>${esc(followUp.residentName)} (Room ${esc(followUp.room)})</strong>
          <div style="font-size:13px;color:var(--ink-secondary);margin-top:3px;">
            ${esc(followUp.drugName)} ${esc(followUp.doseDisplay)} given at ${fmtTime(followUp.administeredAt)} for <strong>${esc(followUp.prnReason)}</strong> (Pre-dose score: <strong>${followUp.prnPreScore}/10</strong>)
          </div>
        </div>

        <div class="field">
          <label>Post-Dose Reassessment Score (0 = No Pain/Symptom, 10 = Worst)</label>
          <div class="pain-scale" id="followup-score-scale">
            ${Array.from({ length: 11 }, (_, i) => `<button type="button" class="pain-btn" data-post-score="${i}">${i}</button>`).join('')}
          </div>
        </div>

        <div class="field">
          <label for="followup-note-input">Clinical Response Note</label>
          <input type="text" id="followup-note-input" class="input" placeholder="e.g. Pain reduced; resident resting comfortably" />
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn" id="btn-cancel-followup">Cancel</button>
          <button type="button" class="btn btn-safe" id="btn-save-followup" disabled>Save PRN Reassessment</button>
        </div>
      </div>
    `;

    openModal('PRN Effectiveness Reassessment', html);
    document.getElementById('btn-cancel-followup').addEventListener('click', closeModal);

    document.querySelectorAll('[data-post-score]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedPost = Number(btn.getAttribute('data-post-score'));
        document.querySelectorAll('[data-post-score]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        document.getElementById('btn-save-followup').disabled = false;
      });
    });

    document.getElementById('btn-save-followup').addEventListener('click', async () => {
      const note = document.getElementById('followup-note-input').value;
      const { ok, data } = await apiFetch('/api/prn-followup', {
        method: 'POST',
        body: JSON.stringify({
          adminId: followUp.adminId,
          postScore: selectedPost,
          note,
          nurseName: NURSE_NAME,
          deviceName: DEVICE_ID,
        }),
      });
      if (!ok) {
        toast(data.message || 'Failed to save follow-up.', 'stop');
        return;
      }
      closeModal();
      toast(`PRN follow-up logged (Pre ${followUp.prnPreScore}/10 -> Post ${selectedPost}/10)`, 'safe');
      await loadState();
    });
  }

  // ==================== PRINTABLE QR LABELS MODAL ====================
  function openQrLabelsModal() {
    const resCards = ui.state.residents
      .map(
        (r) => `
        <div class="qr-label-card">
          <div class="qr-label-svg">${window.MedPassQR.renderQrSvg(r.qrPayload, { sizePx: 88 })}</div>
          <div class="qr-label-meta">
            <span class="qr-label-type">Resident Wristband</span>
            <span class="qr-label-title">${esc(r.name)}</span>
            <span class="qr-label-sub">Room ${esc(r.room)} · <span style="white-space:nowrap;">DOB ${esc(r.birthDate)}</span></span>
            <span class="qr-label-raw">${esc(r.qrPayload)}</span>
          </div>
        </div>`
      )
      .join('');

    const ordCards = ui.state.orders
      .map((o) => {
        const owner = ui.state.residents.find((r) => r.id === o.patientId);
        return `
        <div class="qr-label-card">
          <div class="qr-label-svg">${window.MedPassQR.renderQrSvg(o.qrPayload, { sizePx: 88 })}</div>
          <div class="qr-label-meta">
            <span class="qr-label-type">${o.isPrn ? 'PRN Med Pack' : 'Scheduled Med Pack'}</span>
            <span class="qr-label-title">${esc(o.drugName)} ${esc(o.doseDisplay)}</span>
            <span class="qr-label-sub">${esc(owner?.name || '')} (Room ${esc(owner?.room || '')})</span>
            <span class="qr-label-raw">${esc(o.qrPayload)}</span>
          </div>
        </div>`;
      })
      .join('');

    const html = `
      <div class="no-print" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--safe-bg);border:1px solid var(--safe-border);padding:12px 14px;border-radius:10px;">
        <div style="font-size:13px;color:var(--safe-ink);">
          <strong>Privacy-Safe ID-Only QR Spec:</strong> Every QR code encodes strictly <span class="mono">MP1:&lt;RES|ORD&gt;:&lt;opaqueId&gt;:&lt;hmac8&gt;</span> — zero PHI, zero drug name, and zero strength in the barcode payload.
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-print-labels">Print / AirPrint Sheet</button>
      </div>

      <h4 style="margin:6px 0 0;">Resident Wristbands (${ui.state.residents.length})</h4>
      <div class="labels-grid">${resCards}</div>

      <h4 style="margin:10px 0 0;">Medication Unit-Dose Labels (${ui.state.orders.length})</h4>
      <div class="labels-grid">${ordCards}</div>
    `;

    openModal('Printable Privacy-Safe QR Label Sheet', html, { wide: true });
    document.getElementById('btn-print-labels').addEventListener('click', () => window.print());
  }

  // ==================== EPIC FHIR R4 & HL7v2 MODAL ====================
  async function openEpicModal(defaultTab = 'connect') {
    ui.epicTab = defaultTab;
    if (!ui.epicConfig) {
      const res = await apiFetch('/api/epic/config');
      if (res.ok) ui.epicConfig = res.data;
    }
    renderEpicModalContent();
  }

  function renderEpicModalContent() {
    const cfg = ui.epicConfig || {};
    const hl7Count = ui.state.hl7Outbox.length;
    const auditCount = ui.state.auditLog.length;

    let bodySection = '';
    if (ui.epicTab === 'connect') {
      const apiRows = (cfg.epicApiSupport || [])
        .map(
          (row) => `
          <tr>
            <td><strong>${esc(row.resource)}</strong></td>
            <td class="mono" style="font-size:12px;">${esc(row.ops)}</td>
            <td><span class="mini-pill ${row.status === 'READ_ONLY_R4' ? 'warn' : row.status === 'WRITEBACK_PATH' ? 'brand' : 'safe'}">${esc(row.status)}</span></td>
            <td>${esc(row.usage)}</td>
          </tr>`
        )
        .join('');

      const patientOptions = (cfg.samplePatients || [])
        .map((p) => `<option value="${esc(p.id)}">${esc(p.label)} (${esc(p.id)})</option>`)
        .join('');

      bodySection = `
        <div style="background:var(--brand-soft);border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;font-size:13px;color:#1e3a8a;">
          <strong>Epic FHIR R4 Integration Status:</strong>
          ${
            ui.state.epicStatus?.connected
              ? `Connected &amp; synced at ${fmtTime(ui.state.epicStatus.lastSyncedAt)} (${esc(ui.state.epicStatus.baseUrl)})`
              : 'Currently running in <strong>Demo Facility Mode</strong> (modeled on exact Epic FHIR R4 resources). Connect to your live Epic R4 Sandbox below.'
          }
        </div>

        <div class="form-grid">
          <form id="epic-token-form" style="border:1px solid var(--border-subtle);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;">
            <div style="font-weight:800;font-size:14.5px;">Option A · Quick Sandbox Bearer Token Sync</div>
            <div style="font-size:12.5px;color:var(--ink-secondary);">
              Paste a temporary Bearer token from <span class="mono">fhir.epic.com/Sandbox</span> ("Try It") to pull a live Epic test patient into MedPass immediately.
            </div>
            <div class="field">
              <label for="epic-base-url">Epic FHIR R4 Base URL</label>
              <input id="epic-base-url" class="input mono" style="font-size:12px;" value="${esc(cfg.defaultBaseUrl || '')}" />
            </div>
            <div class="field">
              <label for="epic-patient-select">Sandbox Patient FHIR ID</label>
              <select id="epic-patient-select" class="input">${patientOptions}</select>
            </div>
            <div class="field">
              <label for="epic-bearer-token">Bearer Access Token</label>
              <input id="epic-bearer-token" type="password" class="input mono" placeholder="Paste Epic OAuth2 Bearer token..." required />
            </div>
            <button type="submit" class="btn btn-primary" id="btn-sync-epic-token">Pull Live Patient from Epic R4</button>
          </form>

          <form id="epic-smart-form" style="border:1px solid var(--border-subtle);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;">
            <div style="font-weight:800;font-size:14.5px;">Option B · SMART on FHIR (OAuth2 + PKCE)</div>
            <div style="font-size:12.5px;color:var(--ink-secondary);">
              Uses Epic's <span class="mono">.well-known/smart-configuration</span> with your registered Non-Production Client ID from <span class="mono">fhir.epic.com/Developer/Apps</span>.
            </div>
            <div class="field">
              <label for="smart-client-id">Epic Non-Production Client ID</label>
              <input id="smart-client-id" class="input mono" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" required />
            </div>
            <div class="field">
              <label for="smart-redirect-uri">Redirect URI (register in Epic App)</label>
              <input id="smart-redirect-uri" class="input mono" style="font-size:12px;" value="${esc(cfg.defaultRedirectUri || '')}" />
            </div>
            <div class="field">
              <label>Requested R4 Scopes</label>
              <div class="mono" style="font-size:11px;color:var(--ink-muted);background:var(--bg-canvas);padding:7px 9px;border-radius:7px;">${esc(cfg.scopes || '')}</div>
            </div>
            <button type="submit" class="btn">Launch SMART OAuth2 Sign-In</button>
          </form>
        </div>

        <div>
          <div style="font-weight:800;font-size:14px;margin-bottom:8px;">Epic FHIR R4 Capability Mapping (Verified Against Epic Specs)</div>
          <div class="table-scroll">
            <table class="api-table">
              <thead>
                <tr><th>Epic API Resource</th><th>Operations</th><th>Mode</th><th>Role in MedPass</th></tr>
              </thead>
              <tbody>${apiRows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (ui.epicTab === 'hl7') {
      if (ui.state.hl7Outbox.length === 0) {
        bodySection = `
          <div style="text-align:center;padding:32px;color:var(--ink-secondary);background:var(--bg-canvas);border-radius:12px;">
            <strong>No HL7v2 RAS^O17 messages queued yet.</strong>
            <p style="margin:6px 0 0;font-size:13px;">Record or hold a medication dose to inspect the live HL7v2 RAS^O17 Epic Bridges message and FHIR R4 MedicationAdministration audit JSON.</p>
          </div>`;
      } else {
        bodySection = ui.state.hl7Outbox
          .map(
            (entry) => `
            <div style="border:1px solid var(--border-subtle);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <strong>${esc(entry.residentName)} · ${esc(entry.drugName)} (${entry.action.toUpperCase()})</strong>
                <span class="mini-pill brand">${esc(entry.messageType)} · ${fmtTime(entry.createdAt)}</span>
              </div>
              <pre class="code-block">${esc(entry.hl7Message)}</pre>
            </div>`
          )
          .join('');
      }
    } else {
      bodySection = `
        <div class="table-scroll">
          <table class="api-table">
            <thead>
              <tr><th>Time</th><th>Event</th><th>Actor / Device</th><th>Detail</th></tr>
            </thead>
            <tbody>
              ${ui.state.auditLog
                .map(
                  (a) => `
                <tr>
                  <td class="mono" style="font-size:11.5px;white-space:nowrap;">${fmtTime(a.timestamp)}</td>
                  <td style="white-space:nowrap;"><span class="mini-pill ${a.type.includes('BLOCK') ? 'stop' : a.type.includes('GIVEN') ? 'safe' : 'brand'}">${esc(a.type)}</span></td>
                  <td style="font-size:12.5px;white-space:nowrap;">${esc(a.actor)}<br/><span style="color:var(--ink-muted);font-size:11px;">${esc(a.device)}</span></td>
                  <td style="font-size:12.5px;">${esc(a.summary)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    const modalHtml = `
      <div class="segmented" style="align-self:flex-start;">
        <button type="button" class="seg-btn ${ui.epicTab === 'connect' ? 'active' : ''}" data-epic-tab="connect">Epic FHIR R4 Sandbox</button>
        <button type="button" class="seg-btn ${ui.epicTab === 'hl7' ? 'active' : ''}" data-epic-tab="hl7">HL7v2 RAS^O17 Outbox <span class="count-badge">${hl7Count}</span></button>
        <button type="button" class="seg-btn ${ui.epicTab === 'audit' ? 'active' : ''}" data-epic-tab="audit">Audit Log <span class="count-badge">${auditCount}</span></button>
      </div>
      ${bodySection}
    `;

    openModal('Epic FHIR R4 Integration & HL7v2 Write-Back', modalHtml, { wide: true });

    document.querySelectorAll('[data-epic-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.epicTab = btn.getAttribute('data-epic-tab');
        renderEpicModalContent();
      });
    });

    const tokenForm = document.getElementById('epic-token-form');
    if (tokenForm) {
      tokenForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btn-sync-epic-token');
        btn.disabled = true;
        btn.textContent = 'Syncing from Epic R4...';
        const { ok, data } = await apiFetch('/api/epic/sync-token', {
          method: 'POST',
          body: JSON.stringify({
            baseUrl: document.getElementById('epic-base-url').value,
            patientId: document.getElementById('epic-patient-select').value,
            accessToken: document.getElementById('epic-bearer-token').value,
          }),
        });
        btn.disabled = false;
        btn.textContent = 'Pull Live Patient from Epic R4';
        if (!ok) {
          toast(data.message || 'Epic FHIR sync failed.', 'stop');
          return;
        }
        closeModal();
        ui.selectedResidentId = data.resident.id;
        ui.verifiedResidentId = data.resident.id;
        toast(`Synced ${data.resident.name} from Epic FHIR R4 (${data.counts.orders} orders, ${data.counts.allergies} allergies)`, 'safe');
        await loadState();
      });
    }

    const smartForm = document.getElementById('epic-smart-form');
    if (smartForm) {
      if (ui.epicLaunchContext?.iss) {
        const baseInp = document.getElementById('epic-base-url');
        if (baseInp) baseInp.value = ui.epicLaunchContext.iss;
      }
      if (cfg.defaultClientId) {
        const cidInp = document.getElementById('smart-client-id');
        if (cidInp && !cidInp.value) cidInp.value = cfg.defaultClientId;
      }
      smartForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { ok, data } = await apiFetch('/api/epic/smart-start', {
          method: 'POST',
          body: JSON.stringify({
            baseUrl: document.getElementById('epic-base-url').value,
            clientId: document.getElementById('smart-client-id').value,
            redirectUri: document.getElementById('smart-redirect-uri').value,
            launch: ui.epicLaunchContext?.launch || '',
          }),
        });
        if (!ok) {
          toast(data.message || 'Could not start SMART on FHIR OAuth2.', 'stop');
          return;
        }
        window.location.href = data.authorizeUrl;
      });
    }
  }

  // ==================== RENDERING ====================
  function updateStepper() {
    const s1 = document.getElementById('step-1-pill');
    const s2 = document.getElementById('step-2-pill');
    const s3 = document.getElementById('step-3-pill');

    [s1, s2, s3].forEach((el) => el.classList.remove('active', 'done'));

    if (!ui.verifiedResidentId) {
      s1.classList.add('active');
    } else if (!ui.activeScan) {
      s1.classList.add('done');
      s2.classList.add('active');
    } else {
      s1.classList.add('done');
      s2.classList.add('done');
      s3.classList.add('active');
    }
  }

  function renderRoster() {
    const container = document.getElementById('resident-roster-list');
    const residents = ui.state.residents;

    container.innerHTML = residents
      .map((r) => {
        const resOrders = ui.state.orders.filter((o) => o.patientId === r.id && o.status === 'active');
        const schedDue = resOrders.filter((o) => !o.isPrn && !o.slotAdmin).length;
        const resAllergies = ui.state.allergies.filter((a) => a.patientId === r.id);
        const hasAlert = resOrders.some(
          (o) =>
            !o.slotAdmin &&
            (o.previewEvaluation?.decision === 'HARD_STOP' || o.previewEvaluation?.decision === 'CLINICAL_HOLD')
        );
        const isSelected = ui.selectedResidentId === r.id;
        const isVerified = ui.verifiedResidentId === r.id;

        return `
          <button
            type="button"
            class="resident-item ${isVerified ? 'verified' : isSelected ? 'selected' : ''}"
            data-select-resident="${esc(r.id)}"
          >
            <div class="res-row-top">
              <div class="res-identity">
                <div class="avatar-circle">${esc(r.initials)}</div>
                <div style="min-width:0;">
                  <div class="res-name">${esc(r.name)}</div>
                  <div class="res-meta">${r.age ? `${r.age}y` : ''} · MRN ${esc(r.mrn)}</div>
                </div>
              </div>
              <span class="room-chip">${esc(r.room)}</span>
            </div>
            <div class="res-tags">
              ${isVerified ? `<span class="mini-pill safe">${cIcon('unlock', 13)}Wristband Verified</span>` : ''}
              <span class="mini-pill ${schedDue > 0 ? 'brand' : 'safe'}">${schedDue > 0 ? `${cIcon('pill', 12)}${schedDue} due` : `${cIcon('check', 13)}Pass complete`}</span>
              ${hasAlert ? `<span class="mini-pill warn">${cIcon('alert', 13)}Safety alert</span>` : ''}
              ${
                resAllergies.length > 0
                  ? `<span class="mini-pill stop">${cIcon('stop', 12)}${esc(resAllergies[0].substance.split(' ')[0])}</span>`
                  : '<span class="mini-pill">NKDA</span>'
              }
            </div>
          </button>`;
      })
      .join('');

    container.querySelectorAll('[data-select-resident]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-select-resident');
        ui.selectedResidentId = id;
        if (ui.verifiedResidentId !== id) {
          ui.activeScan = null;
        }
        renderAll();
      });
    });

    // Pending PRN Follow-Ups box in left rail
    const railBox = document.getElementById('prn-followup-rail');
    const railItems = document.getElementById('prn-followup-rail-items');
    const pending = ui.state.pendingPrnFollowUps || [];
    if (pending.length === 0) {
      railBox.classList.add('hidden');
    } else {
      railBox.classList.remove('hidden');
      railItems.innerHTML = pending
        .map(
          (f) => `
          <div class="followup-item">
            <div class="followup-item-head">${esc(f.residentName)} · ${esc(f.drugName)}</div>
            <div class="followup-item-sub">Given ${fmtTime(f.administeredAt)} (Pre ${f.prnPreScore}/10)</div>
            <button type="button" class="btn btn-sm btn-warn" style="margin-top:4px;" data-open-followup="${esc(f.adminId)}">
              ${cIcon('bell', 14)}Log Post-Dose Score
            </button>
          </div>`
        )
        .join('');

      railItems.querySelectorAll('[data-open-followup]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const adminId = btn.getAttribute('data-open-followup');
          const fu = pending.find((p) => p.adminId === adminId);
          if (fu) openPrnFollowUpModal(fu);
        });
      });
    }
  }

  function renderMainStage() {
    const main = document.getElementById('main-stage');
    const resident = ui.state.residents.find((r) => r.id === ui.selectedResidentId);

    // Step 1: No resident selected yet
    if (!resident) {
      const scenarios = [
        {
          id: 'pat-eleanor-vance',
          hint: 'Clean scheduled pass (Lisinopril), HR 54 bpm Clinical Hold Alert (Metoprolol), and PRN Acetaminophen with 24h cap tracker.',
        },
        {
          id: 'pat-marcus-thorne',
          hint: 'Severe Penicillin Allergy HARD STOP (Amoxicillin), Late Administration soft warning (+78m), and PRN Oxycodone Too-Soon block.',
        },
        {
          id: 'pat-clara-chen',
          hint: 'High-Alert Warfarin with elevated INR 4.2 Hold Alert, plus Furosemide ready for live Multi-iPad Double-Dose testing.',
        },
        {
          id: 'pat-robert-alvarez',
          hint: 'High-Alert Insulin Lispro (Blood Glucose check), clean Metformin, and a Discontinued Spironolactone HARD STOP test.',
        },
      ];

      const scenarioCards = ui.state.residents
        .map((r) => {
          const sc = scenarios.find((s) => s.id === r.id);
          return `
            <div class="scenario-card">
              <div class="scenario-head">
                <span class="scenario-name">${esc(r.name)}</span>
                <span class="room-chip">${cIcon('pin', 13)}Room ${esc(r.room)}</span>
              </div>
              <p class="scenario-desc">${esc(sc?.hint || 'Synced live from Epic FHIR R4 Sandbox.')}</p>
              <div class="scenario-foot">
                <span class="qr-code-tag">${esc(r.qrPayload)}</span>
                <button type="button" class="btn btn-primary btn-sm" data-quick-verify-res="${esc(r.qrPayload)}">
                  ${cIcon('keylock', 14)}Scan Wristband
                </button>
              </div>
            </div>`;
        })
        .join('');

      main.innerHTML = `
        <section class="scan-start-card">
          <div class="scan-start-hero">
            <div class="scan-start-copy">
              <h2>${cIcon('shield', 22, 'mr-1.5')}Start a Safe Medication Pass</h2>
              <p>
                Scan a resident's privacy-safe wristband QR to unlock their active orders, allergies, vital/lab hold checks, and PRN intervals.
              </p>
            </div>
            <button type="button" class="btn btn-primary btn-lg" id="btn-hero-scan-resident">
              ${cIcon('keylock', 17)}Scan Resident Wristband
            </button>
          </div>

          <div>
            <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-muted);margin-bottom:10px;">
              Demo Unit Residents · 1-Tap Wristband Scan
            </div>
            <div class="scenario-grid">${scenarioCards}</div>
          </div>
        </section>
      `;

      document.getElementById('btn-hero-scan-resident').addEventListener('click', () => openScannerModal('resident'));
      main.querySelectorAll('[data-quick-verify-res]').forEach((btn) => {
        btn.addEventListener('click', () => handleResidentQrScan(btn.getAttribute('data-quick-verify-res')));
      });
      return;
    }

    const isVerified = ui.verifiedResidentId === resident.id;
    const resAllergies = ui.state.allergies.filter((a) => a.patientId === resident.id);
    const resObs = ui.state.observations.filter((o) => o.patientId === resident.id);

    // Deduplicate observations to latest per LOINC
    const latestObsMap = new Map();
    for (const o of resObs) {
      const prev = latestObsMap.get(o.loinc);
      if (!prev || new Date(o.effectiveDateTime) > new Date(prev.effectiveDateTime)) {
        latestObsMap.set(o.loinc, o);
      }
    }
    const latestObs = Array.from(latestObsMap.values());

    const allergiesHtml =
      resAllergies.length > 0
        ? resAllergies
            .map(
              (a) =>
                `<span class="allergy-pill ${a.criticality === 'low' ? 'low' : ''}" title="${esc(a.reaction)}">${cIcon('alert', 13)}${esc(a.substance)} · ${esc(a.reaction)}</span>`
            )
            .join('')
        : `<span class="allergy-pill nkda">${cIcon('check', 13)}NKDA (No Known Drug Allergies)</span>`;

    const vitalsHtml =
      latestObs.length > 0
        ? latestObs
            .map((v) => {
              const isAlert =
                (v.loinc === '8867-4' && v.value < 60) ||
                (v.loinc === '8480-6' && v.value < 100) ||
                (v.loinc === '6301-6' && v.value > 3.5) ||
                (v.loinc === '2339-0' && v.value < 70);
              return `
                <span class="vital-chip ${isAlert ? 'alert' : ''}" title="${esc(v.source)} · ${fmtTime(v.effectiveDateTime)}">
                  <span class="vital-label">${esc(v.shortLabel)}</span>
                  <span class="vital-val">${esc(v.value)}</span>
                  <span style="font-size:11px;color:var(--ink-muted);">${esc(v.unit)}</span>
                </span>`;
            })
            .join('')
        : '<span style="font-size:12.5px;color:var(--ink-muted);">No vitals/labs recorded</span>';

    const bannerHtml = `
      <section class="resident-banner">
        <div class="banner-top">
          <div class="banner-id-block">
            <div class="banner-avatar ${isVerified ? '' : 'unverified'}">${esc(resident.initials)}</div>
            <div>
              <div class="banner-name-row">
                <h2 class="banner-name">${esc(resident.name)}</h2>
                <span class="verified-badge ${isVerified ? '' : 'unverified'}">
                  ${isVerified ? `${cIcon('unlock', 14)}Wristband Verified` : `${cIcon('lock', 14)}Wristband Not Yet Scanned`}
                </span>
              </div>
              <div class="banner-demographics">
                <span>Room <strong>${esc(resident.room)}</strong></span>
                <span>DOB <strong class="mono">${esc(resident.birthDate)}</strong>${resident.age ? ` (${resident.age}y)` : ''}</span>
                <span>MRN <strong class="mono">${esc(resident.mrn)}</strong></span>
                <span>${esc(resident.codeStatus)}</span>
                <span>${esc(resident.primaryProvider)}</span>
              </div>
            </div>
          </div>

          <div style="display:flex;gap:8px;align-items:center;">
            ${
              !isVerified
                ? `<button type="button" class="btn btn-primary" id="btn-verify-this-wristband">${cIcon('keylock', 15)}Scan ${esc(resident.name.split(' ')[0])}'s Wristband</button>`
                : `<button type="button" class="btn btn-sm" id="btn-switch-resident">End Pass</button>`
            }
          </div>
        </div>

        <div class="banner-clinical-strip">
          <div class="clinical-box">
            <div class="clinical-box-head">
              <span>${cIcon(resAllergies.length > 0 ? 'alert' : 'shield', 14)}Allergies (FHIR AllergyIntolerance)</span>
            </div>
            <div class="pill-list">${allergiesHtml}</div>
          </div>
          <div class="clinical-box">
            <div class="clinical-box-head">
              <span>${cIcon('vitals', 14)}Latest Vitals &amp; Labs (FHIR Observation)</span>
              <button type="button" class="btn btn-sm btn-ghost" style="min-height:24px;padding:0 6px;" id="btn-log-vital">+ Log Vital</button>
            </div>
            <div class="pill-list">${vitalsHtml}</div>
          </div>
        </div>
      </section>
    `;

    // If Step 3 active scan is open, render Verification Card right below resident banner
    if (isVerified && ui.activeScan) {
      main.innerHTML = bannerHtml + renderStep3VerificationHtml(ui.activeScan);
      wireBannerEvents(resident);
      wireStep3Events(ui.activeScan);
      return;
    }

    // If resident selected from roster but NOT yet wristband-verified, gate MAR safely
    if (!isVerified) {
      main.innerHTML =
        bannerHtml +
        `
        <section class="scan-start-card" style="align-items:flex-start;">
          <div>
            <h3 style="margin:0 0 6px;font-size:18px;font-weight:800;">${cIcon('lock', 18, 'mr-1.5')}Wristband Verification Required</h3>
            <p style="margin:0;color:var(--ink-secondary);">
              To prevent wrong-resident medication errors, scan <strong>${esc(resident.name)}'s</strong> ID-only wristband QR (<span class="mono">${esc(resident.qrPayload)}</span>) before scanning medications.
            </p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-lg" id="btn-gate-scan-this">${cIcon('keylock', 16)}Simulate Wristband Scan (${esc(resident.opaqueId)})</button>
            <button type="button" class="btn btn-lg" id="btn-gate-open-camera">Open Camera Scanner</button>
          </div>
        </section>`;
      wireBannerEvents(resident);
      document.getElementById('btn-gate-scan-this').addEventListener('click', () => handleResidentQrScan(resident.qrPayload));
      document.getElementById('btn-gate-open-camera').addEventListener('click', () => openScannerModal('resident'));
      return;
    }

    // Step 2: Verified Resident MAR (Scheduled / PRN / History)
    const residentOrders = ui.state.orders.filter((o) => o.patientId === resident.id);
    const scheduledOrders = residentOrders.filter((o) => !o.isPrn);
    const prnOrders = residentOrders.filter((o) => o.isPrn);
    const residentAdmins = ui.state.administrations.filter((a) => a.patientId === resident.id);

    const otherResident = ui.state.residents.find((r) => r.id !== resident.id);
    const wrongResidentOrder = otherResident && ui.state.orders.find((o) => o.patientId === otherResident.id && o.status === 'active');

    let tabBodyHtml = '';
    if (ui.activeTab === 'scheduled') {
      tabBodyHtml = `<div class="med-list">${scheduledOrders.map((o) => renderOrderCardHtml(o)).join('') || '<div class="med-card">No scheduled medications for this resident.</div>'}</div>`;
    } else if (ui.activeTab === 'prn') {
      tabBodyHtml = `<div class="med-list">${prnOrders.map((o) => renderOrderCardHtml(o)).join('') || '<div class="med-card">No PRN medications ordered for this resident.</div>'}</div>`;
    } else {
      tabBodyHtml = renderHistoryListHtml(residentAdmins);
    }

    const actionBarHtml = `
      <section class="scan-action-bar">
        <div class="scan-bar-left">
          <button type="button" class="btn btn-primary btn-lg" id="btn-open-med-scanner">
            ${cIcon('pill', 17)}Scan Medication Label
          </button>
          ${
            wrongResidentOrder
              ? `<button type="button" class="btn btn-sm" id="btn-test-wrong-res" title="Simulates scanning another resident's medication QR to verify HARD STOP">
                  ${cIcon('stop', 14)}Test Wrong-Patient Scan
                </button>`
              : ''
          }
          <button type="button" class="btn btn-sm" id="btn-test-tampered-qr" title="Simulates scanning a forged QR signature">
            ${cIcon('alert', 14)}Test Tampered QR
          </button>
        </div>
        <div class="scan-bar-right">
          <span style="font-size:12px;color:var(--ink-muted);">${cIcon('keylock', 14)}All scans verify HMAC signature server-side</span>
        </div>
      </section>

      <div class="tabs-bar">
        <div class="segmented" role="tablist">
          <button type="button" class="seg-btn ${ui.activeTab === 'scheduled' ? 'active' : ''}" data-mar-tab="scheduled">
            ${cIcon('calendar', 14)}Scheduled <span class="count-badge">${scheduledOrders.length}</span>
          </button>
          <button type="button" class="seg-btn ${ui.activeTab === 'prn' ? 'active' : ''}" data-mar-tab="prn">
            ${cIcon('pill', 14)}PRN (As Needed) <span class="count-badge">${prnOrders.length}</span>
          </button>
          <button type="button" class="seg-btn ${ui.activeTab === 'history' ? 'active' : ''}" data-mar-tab="history">
            ${cIcon('check', 14)}History &amp; Follow-Ups <span class="count-badge">${residentAdmins.length}</span>
          </button>
        </div>
      </div>
    `;

    main.innerHTML = bannerHtml + actionBarHtml + tabBodyHtml;
    wireBannerEvents(resident);

    document.getElementById('btn-open-med-scanner').addEventListener('click', () => openScannerModal('medication'));
    const wrongBtn = document.getElementById('btn-test-wrong-res');
    if (wrongBtn && wrongResidentOrder) {
      wrongBtn.addEventListener('click', () => handleMedicationQrScan(wrongResidentOrder.qrPayload));
    }
    document.getElementById('btn-test-tampered-qr').addEventListener('click', () =>
      handleMedicationQrScan('MP1:ORD:ORD841A2:BAD0F00D')
    );

    main.querySelectorAll('[data-mar-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.activeTab = btn.getAttribute('data-mar-tab');
        renderMainStage();
      });
    });

    main.querySelectorAll('[data-scan-order-qr]').forEach((btn) => {
      btn.addEventListener('click', () => handleMedicationQrScan(btn.getAttribute('data-scan-order-qr')));
    });

    main.querySelectorAll('[data-sim-second-ipad]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orderId = btn.getAttribute('data-sim-second-ipad');
        const { ok, data } = await apiFetch('/api/demo/simulate-ipad', {
          method: 'POST',
          body: JSON.stringify({ residentId: resident.id, orderId }),
        });
        if (!ok) {
          toast(data.message || 'Could not simulate 2nd iPad.', 'warn');
        } else {
          toast('Simulated Nurse B on iPad #2 giving this dose — now try scanning it to test Double-Dose HARD STOP!', 'warn');
          await loadState();
        }
      });
    });

    main.querySelectorAll('[data-history-followup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const adminId = btn.getAttribute('data-history-followup');
        const fu = (ui.state.pendingPrnFollowUps || []).find((p) => p.adminId === adminId);
        if (fu) openPrnFollowUpModal(fu);
      });
    });
  }

  function wireBannerEvents(resident) {
    const verifyBtn = document.getElementById('btn-verify-this-wristband');
    if (verifyBtn) {
      verifyBtn.addEventListener('click', () => handleResidentQrScan(resident.qrPayload));
    }
    const switchBtn = document.getElementById('btn-switch-resident');
    if (switchBtn) {
      switchBtn.addEventListener('click', () => {
        ui.verifiedResidentId = null;
        ui.selectedResidentId = null;
        ui.activeScan = null;
        renderAll();
      });
    }
    const vitalBtn = document.getElementById('btn-log-vital');
    if (vitalBtn) {
      vitalBtn.addEventListener('click', () => openAddVitalModal(resident));
    }
  }

  function renderOrderCardHtml(o) {
    const ev = o.previewEvaluation;
    const given = o.slotAdmin && o.slotAdmin.status === 'completed';
    const held = o.slotAdmin && o.slotAdmin.status === 'not-done';
    const inactive = o.status !== 'active';

    const tags = [];
    if (inactive) {
      tags.push(`<span class="status-tag stop">${cIcon('stop', 13)}Discontinued · Do Not Give</span>`);
    } else if (given) {
      tags.push(`<span class="status-tag safe">${cIcon('check', 13)}Given ${fmtTime(o.slotAdmin.administeredAt)} by ${esc(o.slotAdmin.nurseName)}</span>`);
    } else if (held) {
      tags.push(`<span class="status-tag warn">${cIcon('decline', 13)}Held ${fmtTime(o.slotAdmin.administeredAt)} · ${esc(o.slotAdmin.reason || 'Clinical hold')}</span>`);
    } else if (o.isPrn && o.prnStatus) {
      if (o.prnStatus.remainingLockMinutes > 0) {
        tags.push(`<span class="status-tag stop">${cIcon('lock', 13)}PRN Locked · Wait ${fmtMinHuman(o.prnStatus.remainingLockMinutes)}</span>`);
      } else {
        tags.push(`<span class="status-tag safe">${cIcon('pill', 13)}PRN Eligible Now (${esc(o.frequency)})</span>`);
      }
    } else if (ev?.timingDeltaMinutes !== null) {
      if (ev.timingDeltaMinutes > 60) {
        tags.push(`<span class="status-tag warn">${cIcon('alarm', 13)}${fmtMinHuman(ev.timingDeltaMinutes)} Overdue</span>`);
      } else if (ev.timingDeltaMinutes < -60) {
        tags.push(`<span class="status-tag warn">${cIcon('alarm', 13)}Early (${fmtMinHuman(ev.timingDeltaMinutes)})</span>`);
      } else {
        tags.push(`<span class="status-tag safe">${cIcon('alarm', 13)}Due Now · ${fmtTime(o.scheduledTime)}</span>`);
      }
    }

    if (o.highAlert) {
      tags.push(`<span class="status-tag warn">${cIcon('alert', 13)}High-Alert</span>`);
    }
    if (!given && !inactive && ev?.blocks?.some((b) => b.code === 'ALLERGY_HARD_STOP')) {
      tags.push(`<span class="status-tag stop">${cIcon('stop', 13)}Allergy Conflict</span>`);
    }
    if (!given && !inactive && ev?.holdAlerts?.length > 0) {
      tags.push(`<span class="status-tag warn">${cIcon('vitals', 13)}${esc(ev.holdAlerts[0].rule.label)} Hold Alert</span>`);
    }

    let prnCapHtml = '';
    if (o.isPrn && o.prnStatus?.max24hMg) {
      const pct = Math.min(100, Math.round((o.prnStatus.cumulative24hMg / o.prnStatus.max24hMg) * 100));
      const barCls = pct >= 90 ? 'stop' : pct >= 70 ? 'warn' : '';
      prnCapHtml = `
        <div class="cap-bar-wrap">
          <div class="cap-bar-label">
            <span>24h ${esc(o.prnStatus.ingredientGroup)} cumulative</span>
            <span class="mono">${o.prnStatus.cumulative24hMg} / ${o.prnStatus.max24hMg} mg</span>
          </div>
          <div class="cap-bar-track"><div class="cap-bar-fill ${barCls}" style="width:${pct}%"></div></div>
        </div>`;
    }

    const canSimIpad = !o.isPrn && !given && !inactive && ev?.decision !== 'HARD_STOP' && ev?.decision !== 'CLINICAL_HOLD';

    return `
      <article class="med-card ${given ? 'given' : ''} ${inactive ? 'discontinued' : ''}">
        <div class="med-info">
          <div class="med-title-row">
            <span class="med-name">${esc(o.drugName)}</span>
            <span class="med-dose">${esc(o.doseDisplay)}</span>
            <span class="med-route">${esc(o.route)} · ${esc(o.form)}</span>
          </div>
          <div class="med-instr">${esc(o.instructions)}</div>
          <div class="med-status-row">${tags.join('')}</div>
          ${prnCapHtml}
        </div>
        <div class="med-actions">
          <button
            type="button"
            class="btn ${given ? '' : 'btn-primary'}"
            data-scan-order-qr="${esc(o.qrPayload)}"
          >
            ${given ? `${cIcon('lock', 15)}Test Re-Scan (Double-Dose)` : `${cIcon('pill', 15)}Scan Pack QR`}
          </button>
          ${
            canSimIpad
              ? `<button type="button" class="btn btn-sm btn-ghost" data-sim-second-ipad="${esc(o.id)}" title="Simulate Nurse B on iPad #2 giving this dose right now">
                  Simulate iPad #2 Giving
                </button>`
              : ''
          }
        </div>
      </article>
    `;
  }

  function renderHistoryListHtml(admins) {
    if (admins.length === 0) {
      return '<div class="med-card">No medication administrations recorded yet for this resident.</div>';
    }
    return `<div class="med-list">${admins
      .map((a) => {
        const needsFollowUp = a.isPrn && a.status === 'completed' && a.prnFollowUp && !a.prnFollowUp.recordedAt;
        return `
          <article class="med-card ${a.status === 'completed' ? 'given' : ''}">
            <div class="med-info">
              <div class="med-title-row">
                <span class="med-name">${esc(a.drugName)}</span>
                <span class="med-dose">${esc(a.doseDisplay)}</span>
                <span class="status-tag ${a.status === 'completed' ? 'safe' : 'warn'}">${a.status === 'completed' ? `${cIcon('check', 13)}GIVEN` : `${cIcon('decline', 13)}HELD`}</span>
                ${a.isPrn ? '<span class="mini-pill brand">PRN</span>' : ''}
              </div>
              <div class="med-instr">
                ${fmtTime(a.administeredAt)} · ${esc(a.nurseName)} (${esc(a.deviceName || 'Unit iPad')}) · ${esc(a.source)}
                ${a.reason ? `<br/><strong>Note:</strong> ${esc(a.reason)}` : ''}
                ${a.prnReason ? `<br/><strong>PRN Indication:</strong> ${esc(a.prnReason)} · Pre-score: ${a.prnPreScore}/10` : ''}
                ${
                  a.prnFollowUp?.recordedAt
                    ? `<br/><strong>Reassessment (${fmtTime(a.prnFollowUp.recordedAt)}):</strong> Post-score ${a.prnFollowUp.postScore}/10 — ${esc(a.prnFollowUp.note)}`
                    : ''
                }
              </div>
            </div>
            <div class="med-actions">
              ${
                needsFollowUp
                  ? `<button type="button" class="btn btn-warn btn-sm" data-history-followup="${esc(a.id)}">${cIcon('bell', 14)}Log Post-Dose Score</button>`
                  : ''
              }
            </div>
          </article>`;
      })
      .join('')}</div>`;
  }

  // ==================== STEP 3 VERIFICATION VIEW ====================
  function renderStep3VerificationHtml(scan) {
    const { resident, order, evaluation, qrPayload } = scan;
    const isHold = evaluation.decision === 'CLINICAL_HOLD';
    const isWarn = evaluation.decision === 'SOFT_WARNING';
    const headerCls = isHold ? 'hold' : isWarn ? 'warn' : 'allow';

    const rightsHtml = evaluation.checks
      .map(
        (c) => `
        <div class="right-box ${esc(c.status)}">
          <div class="right-label">${esc(c.label)}</div>
          <div class="right-val">${
            c.status === 'PASS'
              ? cIcon('check', 14)
              : c.status === 'HOLD'
              ? cIcon('vitals', 14)
              : c.status === 'WARN'
              ? cIcon('alert', 14)
              : cIcon('stop', 14)
          }${esc(c.detail)}</div>
        </div>`
      )
      .join('');

    const holdAlertsHtml = evaluation.holdAlerts
      .map((ha) => {
        const canRecheckBedside = ['8867-4', '8480-6', '2339-0'].includes(ha.rule.loinc);
        return `
          <div class="alert-panel hold">
            <div class="alert-panel-title">${cIcon('vitals', 16)}${esc(ha.title)}</div>
            <div class="alert-panel-detail">${esc(ha.detail)}</div>
            ${
              canRecheckBedside
                ? `
              <div class="inline-vital-box">
                <span style="font-size:13px;font-weight:700;">Recheck Bedside ${esc(ha.rule.label)} Now:</span>
                <div class="inline-vital-form">
                  <input type="number" step="0.1" class="input mono" style="width:110px;" id="recheck-vital-input" placeholder="${esc(ha.rule.threshold)}" />
                  <span style="font-size:12.5px;color:var(--ink-secondary);">${esc(ha.rule.unit)}</span>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    id="btn-save-recheck-vital"
                    data-loinc="${esc(ha.rule.loinc)}"
                    data-label="${esc(ha.rule.label)}"
                    data-short="${esc(ha.observation?.shortLabel || ha.rule.label)}"
                    data-unit="${esc(ha.rule.unit)}"
                  >
                    Update &amp; Re-Verify
                  </button>
                </div>
              </div>`
                : ''
            }
          </div>`;
      })
      .join('');

    const softWarningsHtml = evaluation.warnings
      .map(
        (w) => `
        <div class="alert-panel">
          <div class="alert-panel-title">${cIcon('alert', 15)}${esc(w.title)}</div>
          <div class="alert-panel-detail">${esc(w.detail)}</div>
        </div>`
      )
      .join('');

    // PRN documentation inputs
    let prnBlockHtml = '';
    if (order.isPrn) {
      const reasons = order.prn?.reasonOptions || ['Pain', 'Fever', 'Breakthrough Symptom'];
      const prnSt = evaluation.prnStatus;
      prnBlockHtml = `
        <div style="border:1.5px solid #bfdbfe;background:#f8fbff;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
            <strong style="font-size:15px;color:var(--brand-primary);">${cIcon('pill', 16)}PRN Documentation Required</strong>
            ${
              prnSt?.max24hMg
                ? `<span class="mini-pill brand">24h ${esc(prnSt.ingredientGroup)}: ${prnSt.cumulative24hMg} + ${order.doseMg} = ${prnSt.projected24hMg} / ${prnSt.max24hMg} mg</span>`
                : ''
            }
          </div>

          <div class="field">
            <label>1. Indication / Reason for PRN Dose</label>
            <div class="chip-group">
              ${reasons
                .map(
                  (r) =>
                    `<button type="button" class="choice-chip ${ui.verifyForm.prnReason === r ? 'selected' : ''}" data-prn-reason="${esc(r)}">${esc(r)}</button>`
                )
                .join('')}
            </div>
          </div>

          <div class="field">
            <label>2. Pre-Dose ${esc(order.prn?.scoreType || 'Pain Score (0-10)')}</label>
            <div class="pain-scale">
              ${Array.from(
                { length: 11 },
                (_, i) =>
                  `<button type="button" class="pain-btn ${ui.verifyForm.prnPreScore === i ? 'selected' : ''}" data-prn-score="${i}">${i}</button>`
              ).join('')}
            </div>
          </div>

          <div style="font-size:12.5px;color:var(--ink-secondary);">
            A ${order.prn?.followUpMinutes || 45}-minute post-dose effectiveness reassessment task will automatically appear in your Unit Roster.
          </div>
        </div>
      `;
    }

    // Soft warning / Override reason section
    const needsReason = evaluation.requiresReason || ui.verifyForm.holdMode;
    const reasonChips = ui.verifyForm.holdMode || isHold
      ? ['Held per vital/lab parameter — prescriber notified', 'Resident refused medication', 'Resident NPO / asleep', 'Prescriber verbally cleared dose']
      : ['Resident was sleeping / resting', 'Aligned with mealtime', 'Resident at physical therapy', 'Delayed due to clinical priority'];

    const reasonSectionHtml = needsReason
      ? `
      <div class="field">
        <label>${ui.verifyForm.holdMode ? 'Hold Reason (Required)' : 'Documented Clinical Reason (Required)'}</label>
        <div class="chip-group">
          ${reasonChips
            .map(
              (chip) =>
                `<button type="button" class="choice-chip ${ui.verifyForm.reason === chip ? 'selected' : ''}" data-reason-chip="${esc(chip)}">${esc(chip)}</button>`
            )
            .join('')}
        </div>
        <input
          type="text"
          id="custom-reason-input"
          class="input"
          style="margin-top:6px;"
          placeholder="Or type specific clinical documentation..."
          value="${esc(ui.verifyForm.customReason)}"
        />
      </div>`
      : '';

    const checkboxesHtml = `
      ${
        order.highAlert
          ? `
        <label class="check-row">
          <input type="checkbox" id="chk-high-alert" ${ui.verifyForm.highAlertConfirmed ? 'checked' : ''} />
          <span>High-Alert Verification: I independently verified <strong>${esc(order.drugName)} ${esc(order.doseDisplay)} (${esc(order.route)})</strong> for ${esc(resident.name)}.</span>
        </label>`
          : ''
      }
      ${
        evaluation.requiresPrescriberOverride && !ui.verifyForm.holdMode
          ? `
        <label class="check-row" style="border-color:var(--warn-solid);background:var(--warn-bg);">
          <input type="checkbox" id="chk-prescriber-override" ${ui.verifyForm.prescriberOverrideConfirmed ? 'checked' : ''} />
          <span>Prescriber Override: Only check if you are administering instead of holding — confirm prescriber was notified and cleared this dose despite the active hold alert.</span>
        </label>`
          : ''
      }
    `;

    // Determine whether Record Admin button is ready
    const effectiveReason = ui.verifyForm.customReason.trim() || ui.verifyForm.reason;
    const canSubmitGiven =
      (!evaluation.requiresReason || Boolean(effectiveReason)) &&
      (!evaluation.requiresPrescriberOverride || ui.verifyForm.prescriberOverrideConfirmed) &&
      (!order.highAlert || ui.verifyForm.highAlertConfirmed) &&
      (!order.isPrn || (Boolean(ui.verifyForm.prnReason) && ui.verifyForm.prnPreScore !== null));

    return `
      <section class="verify-card" id="step3-verify-card">
        <div class="verify-header ${headerCls}">
          <div>
            <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--ink-secondary);">
              Step 3 · Verify &amp; Record ${order.isPrn ? '(PRN)' : '(Scheduled)'}
            </div>
            <div style="font-size:21px;font-weight:800;margin-top:2px;">
              ${esc(order.drugName)} <span class="mono" style="color:var(--brand-primary);">${esc(order.doseDisplay)}</span>
            </div>
            <div style="font-size:13px;color:var(--ink-secondary);margin-top:2px;">
              ${esc(order.form)} · ${esc(order.route)} · ${esc(order.instructions)}
            </div>
          </div>
          <div style="text-align:right;">
            <span class="qr-code-tag">${cIcon('keylock', 13)}ID-Only QR ${esc(qrPayload)}</span>
          </div>
        </div>

        <div class="verify-body">
          <div class="rights-grid">${rightsHtml}</div>
          ${holdAlertsHtml}
          ${softWarningsHtml}
          ${prnBlockHtml}
          ${reasonSectionHtml}
          ${checkboxesHtml}
        </div>

        <div class="verify-footer">
          <button type="button" class="btn btn-lg" id="btn-cancel-step3">Cancel</button>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-lg ${isHold ? 'btn-warn' : ''}" id="btn-hold-dose">
              ${cIcon('decline', 16)}${isHold ? 'Hold Dose & Document (Recommended)' : 'Hold / Not Given'}
            </button>
            <button type="button" class="btn btn-safe btn-lg" id="btn-record-given" ${canSubmitGiven ? '' : 'disabled'}>
              ${cIcon('check', 16)}Record Administration
            </button>
          </div>
        </div>
      </section>
    `;
  }

  function wireStep3Events(scan) {
    document.getElementById('btn-cancel-step3').addEventListener('click', () => {
      ui.activeScan = null;
      renderAll();
    });

    const recheckBtn = document.getElementById('btn-save-recheck-vital');
    if (recheckBtn) {
      recheckBtn.addEventListener('click', () => {
        const val = document.getElementById('recheck-vital-input').value;
        submitVitalInline(
          scan.resident.id,
          recheckBtn.getAttribute('data-loinc'),
          recheckBtn.getAttribute('data-label'),
          recheckBtn.getAttribute('data-short'),
          recheckBtn.getAttribute('data-unit'),
          val
        );
      });
    }

    document.querySelectorAll('[data-prn-reason]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.verifyForm.prnReason = btn.getAttribute('data-prn-reason');
        renderMainStage();
      });
    });

    document.querySelectorAll('[data-prn-score]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.verifyForm.prnPreScore = Number(btn.getAttribute('data-prn-score'));
        renderMainStage();
      });
    });

    document.querySelectorAll('[data-reason-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.verifyForm.reason = btn.getAttribute('data-reason-chip');
        renderMainStage();
      });
    });

    const customInput = document.getElementById('custom-reason-input');
    if (customInput) {
      customInput.addEventListener('input', (e) => {
        ui.verifyForm.customReason = e.target.value;
        // Enable/disable Record button dynamically without losing input focus
        const recBtn = document.getElementById('btn-record-given');
        if (recBtn) {
          const eff = ui.verifyForm.customReason.trim() || ui.verifyForm.reason;
          const ok =
            (!scan.evaluation.requiresReason || Boolean(eff)) &&
            (!scan.evaluation.requiresPrescriberOverride || ui.verifyForm.prescriberOverrideConfirmed) &&
            (!scan.order.highAlert || ui.verifyForm.highAlertConfirmed) &&
            (!scan.order.isPrn || (Boolean(ui.verifyForm.prnReason) && ui.verifyForm.prnPreScore !== null));
          recBtn.disabled = !ok;
        }
      });
    }

    const chkHigh = document.getElementById('chk-high-alert');
    if (chkHigh) {
      chkHigh.addEventListener('change', (e) => {
        ui.verifyForm.highAlertConfirmed = e.target.checked;
        renderMainStage();
      });
    }

    const chkOverride = document.getElementById('chk-prescriber-override');
    if (chkOverride) {
      chkOverride.addEventListener('change', (e) => {
        ui.verifyForm.prescriberOverrideConfirmed = e.target.checked;
        renderMainStage();
      });
    }

    document.getElementById('btn-hold-dose').addEventListener('click', () => {
      const eff = ui.verifyForm.customReason.trim() || ui.verifyForm.reason;
      if (!eff) {
        if (scan.evaluation.holdAlerts.length > 0) {
          ui.verifyForm.reason = `Held per clinical parameter (${scan.evaluation.holdAlerts[0].rule.instruction}) — prescriber notified`;
          submitPassAction('held');
          return;
        }
        ui.verifyForm.holdMode = true;
        renderMainStage();
        toast('Select or type a hold reason, then tap Hold / Not Given again.', 'warn');
        return;
      }
      submitPassAction('held');
    });

    document.getElementById('btn-record-given').addEventListener('click', () => submitPassAction('given'));
  }

  function showView(viewName) {
    const homeEl = document.getElementById('view-home');
    const appEl = document.getElementById('view-app');
    if (viewName === 'app') {
      homeEl.classList.add('hidden');
      appEl.classList.remove('hidden');
    } else {
      appEl.classList.add('hidden');
      homeEl.classList.remove('hidden');
      requestAnimationFrame(() => {
        if (typeof window.rebuildMedPassHeroCollage === 'function') {
          window.rebuildMedPassHeroCollage();
        }
      });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderHomeSampleQr() {
    const box = document.getElementById('home-sample-qr');
    if (!box || !window.MedPassQR) return;
    const payload = ui.state?.residents?.[0]?.qrPayload || 'MP1:RES:RES7K9P2:2A51527E';
    box.innerHTML = window.MedPassQR.renderQrSvg(payload, { sizePx: 84 });
  }

  function renderAll() {
    if (!ui.state) return;
    document.getElementById('facility-subtitle').textContent = ui.state.facilityName;
    renderHomeSampleQr();
    updateSyncPill();
    updateStepper();
    renderRoster();
    renderMainStage();
  }

  async function launchDemoPass() {
    showView('app');
    if (ui.state?.residents?.length) {
      await handleResidentQrScan(ui.state.residents[0].qrPayload);
    }
  }

  // ==================== BOOTSTRAP ====================
  function wireGlobalEvents() {
    // Hilos Homepage CTAs — launch Calma Staff eMAR directly
    ['home-nav-launch', 'home-btn-open-mar', 'home-unit-open-mar', 'footer-open-mar', 'footer-cta-mar'].forEach(
      (id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', () => { window.location.href = './calma-clinic.html?direct=1'; });
      }
    );

    ['home-btn-demo-pass', 'footer-demo-pass'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => { window.location.href = './calma-clinic.html?direct=1&demo=pass'; });
    });

    ['home-nav-labels', 'home-unit-open-labels', 'footer-open-labels'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', openQrLabelsModal);
    });

    ['home-nav-epic', 'home-link-epic', 'footer-open-epic'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => openEpicModal('connect'));
    });

    const footerHl7 = document.getElementById('footer-open-hl7');
    if (footerHl7) footerHl7.addEventListener('click', () => openEpicModal('hl7'));

    const footerAudit = document.getElementById('footer-open-audit');
    if (footerAudit) footerAudit.addEventListener('click', () => openEpicModal('audit'));

    // FAQ Accordion
    document.querySelectorAll('#hilos-faq-list .faq-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        const isOpen = item.classList.contains('open');
        item.classList.toggle('open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
        btn.querySelector('.faq-toggle').textContent = isOpen ? '+' : '×';
      });
    });

    // Live Unit MAR App Controls
    const backHome = document.getElementById('btn-back-home');
    if (backHome) backHome.addEventListener('click', () => showView('home'));

    document.getElementById('btn-scan-resident-rail').addEventListener('click', () => openScannerModal('resident'));
    document.getElementById('btn-open-labels').addEventListener('click', openQrLabelsModal);
    document.getElementById('btn-open-epic').addEventListener('click', () => openEpicModal('connect'));
    document.getElementById('btn-dismiss-hardstop').addEventListener('click', closeHardStop);
    document.getElementById('btn-close-generic-modal').addEventListener('click', closeModal);
    document.getElementById('generic-modal').addEventListener('click', (e) => {
      if (e.target.id === 'generic-modal') closeModal();
    });
    document.getElementById('btn-reset-demo').addEventListener('click', async () => {
      await apiFetch('./api/demo/reset', { method: 'POST' });
      ui.activeScan = null;
      ui.verifiedResidentId = null;
      ui.selectedResidentId = null;
      toast('Demo shift reset to fresh state.', 'safe');
      await loadState();
    });
  }

  async function init() {
    wireGlobalEvents();
    renderHomeSampleQr();
    const hasBackend = await loadState();
    if (hasBackend) {
      connectSse();
    }

    // Check URL query params for direct app launch, EHR-initiated SMART launch (?iss&launch), or OAuth2 callback
    const params = new URLSearchParams(window.location.search);
    const issParam = params.get('iss');
    const launchParam = params.get('launch');
    if (issParam || launchParam) {
      ui.epicLaunchContext = { iss: issParam || '', launch: launchParam || '' };
      showView('app');
      toast('Epic EHR Sandbox launch detected — ready to sync patient.', 'safe');
      openEpicModal('connect');
    } else if (params.get('view') === 'app') {
      showView('app');
    }
    if (params.get('epicConnected') === '1') {
      showView('app');
      const pid = params.get('patientId');
      if (pid) {
        ui.selectedResidentId = pid;
        ui.verifiedResidentId = pid;
      }
      toast('Connected & synced patient from Epic FHIR R4 Sandbox!', 'safe');
      window.history.replaceState({}, '', './?view=app');
      renderAll();
    } else if (params.get('epicError')) {
      showView('app');
      toast(`Epic SMART OAuth error: ${params.get('epicError')}`, 'stop');
      window.history.replaceState({}, '', './?view=app');
    }
  }

  init();
})();
